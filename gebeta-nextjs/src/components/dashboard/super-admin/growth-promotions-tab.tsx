import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Archive,
  BadgePercent,
  CheckCircle2,
  Clock3,
  Download,
  Pause,
  Play,
  Plus,
  Ticket,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/catalog";
import type { Promotion, PromotionFunding } from "@/services/dashboard/types";
import {
  computePromotionFundingSplit,
  derivePromotionStatus,
  detectPromotionConflicts,
  GROWTH_AUDIENCE_SEGMENTS,
  PROMOTION_TYPES,
  type GrowthOverviewResult,
} from "@/services/dashboard/growth-rules";
import { useDashboardMutation } from "../hooks";
import { ModalDialog, StepProgress } from "./controls";
import { DataTable } from "./data-table";
import { csvCell } from "./hooks";
import { DetailList, dateLabel, type SuperAdminPageProps } from "./page-utils";
import { DetailDrawer, InlineNotice, MetricCard, SectionPanel, Status } from "./ui";

const contains = (q: string, ...vals: Array<string | number | undefined>) =>
  vals.join(" ").toLowerCase().includes(q.trim().toLowerCase());

export function GrowthPromotionsTab({
  data,
  overview,
  nowMs,
}: {
  data: SuperAdminPageProps["data"];
  overview: GrowthOverviewResult;
  nowMs: number;
}) {
  const mutation = useDashboardMutation();
  const [subTab, setSubTab] = useState<"all" | "coupons" | "analytics">("all");
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selected, setSelected] = useState<Promotion | null>(null);
  const [showWizard, setShowWizard] = useState(false);
  const [showCouponGen, setShowCouponGen] = useState(false);
  const [wizardStep, setWizardStep] = useState(0);

  // 5-step wizard state
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [terms, setTerms] = useState("One promotion per order. Cannot be combined.");
  const [promoType, setPromoType] = useState<NonNullable<Promotion["type"]>>("percentage");
  const [funding, setFunding] = useState<PromotionFunding>("platform");
  const [platformSharePct, setPlatformSharePct] = useState(50);
  const [vendorId, setVendorId] = useState("platform");
  const [amount, setAmount] = useState(15);
  const [maxDiscount, setMaxDiscount] = useState(200);
  const [minimum, setMinimum] = useState(250);
  const [budget, setBudget] = useState(10000);
  const [target, setTarget] = useState<string>(GROWTH_AUDIENCE_SEGMENTS[0]);
  const [limit, setLimit] = useState(100);
  const [perCustomerLimit, setPerCustomerLimit] = useState(1);
  const [couponRequired, setCouponRequired] = useState(true);
  const [startsAt, setStartsAt] = useState(() => new Date(nowMs).toISOString().slice(0, 10));
  const [endsAt, setEndsAt] = useState(() => new Date(nowMs + 30 * 86400000).toISOString().slice(0, 10));

  // Coupon generator state
  const [cpnPromoId, setCpnPromoId] = useState(data.promotions[0]?.id ?? "");
  const [cpnPrefix, setCpnPrefix] = useState("GEBETA");
  const [cpnScope, setCpnScope] = useState<"public" | "unique">("unique");
  const [cpnCount, setCpnCount] = useState(5);
  const [cpnLimit, setCpnLimit] = useState(1);

  const promotions = useMemo(() => {
    return data.promotions.filter((p) => {
      const st = derivePromotionStatus(p, nowMs);
      if (statusFilter !== "all" && st !== statusFilter) return false;
      const biz = p.vendorId === "platform" ? "Platform-wide" : data.vendors.find((v) => v.id === p.vendorId)?.name ?? p.vendorId;
      return contains(q, p.id, p.name, p.title, p.target, biz);
    });
  }, [data.promotions, data.vendors, q, statusFilter, nowMs]);

  const coupons = data.superAdmin?.coupons ?? [];
  const conflicts = useMemo(
    () =>
      detectPromotionConflicts(
        {
          vendorId,
          target,
          startsAt: `${startsAt}T00:00:00.000Z`,
          endsAt: `${endsAt}T23:59:59.000Z`,
        },
        data.promotions,
        nowMs,
      ),
    [vendorId, target, startsAt, endsAt, data.promotions, nowMs],
  );

  function exportCouponsCsv() {
    const header = ["Code", "Promotion", "Scope", "Target", "Used", "Limit", "Active", "Expires"];
    const rows = coupons.map((c) => [c.code, c.promotionId, c.scope, c.targetSegment, c.used, c.usageLimit, c.active ? "Yes" : "No", c.expiresAt]);
    const url = URL.createObjectURL(
      new Blob([[header, ...rows].map((r) => r.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "gebeta-coupons.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${coupons.length} coupon(s) (demo CSV)`);
  }

  return (
    <div className="gd-sa-page-stack">
      <div className="gd-sa-grid-4">
        <MetricCard label="Total promotions" value={overview.kpis.totalPromotions} icon={BadgePercent} tone="plum" detail={`${overview.kpis.activePromotions} active now`} />
        <MetricCard label="Scheduled / Expired" value={overview.kpis.scheduledPromotions} icon={Clock3} tone="blue" detail={`${overview.kpis.expiredPromotions} expired`} />
        <MetricCard label="Total redemptions" value={overview.kpis.totalRedemptions} icon={CheckCircle2} tone="green" detail="Across all promo codes" />
        <MetricCard label="Discount value granted" value={overview.kpis.estimatedDiscountValue} icon={TrendingUp} tone="orange" format={(v) => formatPrice(Math.round(v))} detail="From order discounts (demo)" />
      </div>

      <InlineNotice tone="info" title="Confirmed Promotion Policy">
        Managed by Gebeta Admin only · Supports platform-funded and business-funded offers · Strictly <strong>one promotion per order</strong> (no stacking).
      </InlineNotice>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <div className="gd-sa-tabs">
          <button className={subTab === "all" ? "active" : ""} onClick={() => setSubTab("all")}>All Promotions ({promotions.length})</button>
          <button className={subTab === "coupons" ? "active" : ""} onClick={() => setSubTab("coupons")}>Coupons ({coupons.length})</button>
          <button className={subTab === "analytics" ? "active" : ""} onClick={() => setSubTab("analytics")}>Analytics</button>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="gd-secondary" onClick={() => setShowCouponGen(true)}><Ticket size={14} /> Generate coupons</button>
          <button className="gd-primary" onClick={() => { setWizardStep(0); setCode(""); setName(""); setTitle(""); setShowWizard(true); }}><Plus size={14} /> Create promotion</button>
        </div>
      </div>

      {subTab === "all" && (
        <>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search code, title, target or business…" style={{ flex: "1 1 240px" }} />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="scheduled">Scheduled</option>
              <option value="paused">Paused</option>
              <option value="draft">Draft</option>
              <option value="expired">Expired</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <DataTable
            rows={promotions}
            viewKey="growth-promos-v2"
            getId={(p) => p.id}
            onRowClick={setSelected}
            columns={[
              {
                id: "promo",
                label: "Promotion",
                sortValue: (p) => p.id,
                exportValue: (p) => p.id,
                render: (p) => (
                  <>
                    <strong>{p.id}</strong>
                    <small>{p.title ?? p.name ?? p.target ?? "All customers"} · {(p.funding ?? "platform")}-funded</small>
                  </>
                ),
              },
              {
                id: "type",
                label: "Type",
                sortValue: (p) => p.type ?? "fixed",
                render: (p) => PROMOTION_TYPES.find((t) => t.id === (p.type ?? "fixed"))?.label ?? (p.type ?? "Fixed"),
              },
              {
                id: "discount",
                label: "Discount",
                sortValue: (p) => p.amount,
                render: (p) => (
                  <strong>{p.type === "percentage" ? `${p.amount}%` : p.type === "free_delivery" ? "Free delivery" : `${formatPrice(p.amount)} off`}</strong>
                ),
              },
              {
                id: "usage",
                label: "Redemptions",
                sortValue: (p) => p.used,
                render: (p) => `${p.used} / ${p.limit}`,
              },
              {
                id: "budget",
                label: "Budget",
                sortValue: (p) => p.budget ?? 0,
                render: (p) => (p.budget ? formatPrice(p.budget) : "—"),
              },
              {
                id: "period",
                label: "Ends",
                sortValue: (p) => p.endsAt,
                render: (p) => dateLabel(p.endsAt),
              },
              {
                id: "status",
                label: "Status",
                sortValue: (p) => derivePromotionStatus(p, nowMs),
                render: (p) => <Status value={derivePromotionStatus(p, nowMs)} />,
              },
            ]}
          />
        </>
      )}

      {subTab === "coupons" && (
        <SectionPanel
          title="Coupon code registry"
          description="Public and unique batch coupon codes linked to promotions."
          action={<button className="gd-secondary" onClick={exportCouponsCsv}><Download size={14} /> Export CSV</button>}
        >
          {coupons.length ? (
            <DataTable
              rows={coupons}
              viewKey="growth-coupons-v2"
              getId={(c) => c.id}
              columns={[
                { id: "code", label: "Code", sortValue: (c) => c.code, render: (c) => <strong>{c.code}</strong> },
                { id: "promo", label: "Promotion", sortValue: (c) => c.promotionId, render: (c) => c.promotionId || "—" },
                { id: "scope", label: "Scope", sortValue: (c) => c.scope, render: (c) => c.scope },
                { id: "target", label: "Audience", sortValue: (c) => c.targetSegment, render: (c) => c.targetSegment },
                { id: "used", label: "Used", sortValue: (c) => c.used, render: (c) => `${c.used} / ${c.usageLimit}` },
                { id: "status", label: "Status", sortValue: (c) => (c.active ? "active" : "disabled"), render: (c) => <Status value={c.active ? "active" : "paused"} /> },
                {
                  id: "action",
                  label: "Action",
                  render: (c) => (
                    <button
                      className="gd-secondary"
                      onClick={(e) => {
                        e.stopPropagation();
                        mutation.mutate({ resource: "promotions", action: "update", id: c.id, value: "coupon_toggle" });
                      }}
                    >
                      {c.active ? "Disable" : "Enable"}
                    </button>
                  ),
                },
              ]}
            />
          ) : (
            <p className="gd-sa-kpi-note">No batch coupons generated yet. Click “Generate coupons” to create public or unique codes.</p>
          )}
        </SectionPanel>
      )}

      {subTab === "analytics" && (
        <SectionPanel title="Promotion performance & attribution" description="Distinguishes attributed order value from incremental causal revenue.">
          <div className="gd-sa-grid-3">
            <div className="gd-sa-mini-stat"><span>Platform-funded offers</span><strong>{data.promotions.filter((p) => (p.funding ?? "platform") === "platform").length}</strong></div>
            <div className="gd-sa-mini-stat"><span>Business-funded offers</span><strong>{data.promotions.filter((p) => p.funding === "business").length}</strong></div>
            <div className="gd-sa-mini-stat"><span>Avg utilization</span><strong>{data.promotions.length ? Math.round(data.promotions.reduce((s, p) => s + p.used / Math.max(1, p.limit), 0) / data.promotions.length * 100) : 0}%</strong></div>
          </div>
          <p className="gd-sa-kpi-note">
            Attributed sales represent orders with recorded discounts in this demo dataset. Real incremental lift requires A/B holdout tracking in the future backend.
          </p>
        </SectionPanel>
      )}

      {selected && (
        <DetailDrawer
          title={selected.id}
          eyebrow="PROMOTION DETAILS"
          onClose={() => setSelected(null)}
          footer={
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button className="gd-secondary" onClick={() => { mutation.mutate({ resource: "promotions", action: "update", id: selected.id, value: "archive" }); setSelected(null); }}>
                <Archive size={14} /> Archive
              </button>
              <button className="gd-primary" onClick={() => { mutation.mutate({ resource: "promotions", action: "update", id: selected.id }); setSelected(null); }}>
                {selected.active ? <Pause size={14} /> : <Play size={14} />}
                {selected.active ? "Pause" : "Resume"}
              </button>
            </div>
          }
        >
          <div className="gd-sa-page-stack">
            <Status value={derivePromotionStatus(selected, nowMs)} />
            <DetailList
              items={[
                ["Title", selected.title ?? selected.name ?? selected.id],
                ["Type", selected.type ?? "fixed"],
                ["Funding", `${selected.funding ?? "platform"}-funded`],
                ["Scope", selected.vendorId === "platform" ? "Platform-wide" : data.vendors.find((v) => v.id === selected.vendorId)?.name ?? selected.vendorId],
                ["Audience", selected.target ?? "All customers"],
                ["Minimum order", formatPrice(selected.minimum)],
                ["Per-customer limit", `${selected.perCustomerLimit ?? 1} use(s)`],
                ["Budget", selected.budget ? formatPrice(selected.budget) : "No cap set"],
                ["Redemptions", `${selected.used} / ${selected.limit}`],
                ["Starts", dateLabel(selected.startsAt)],
                ["Ends", dateLabel(selected.endsAt)],
              ]}
            />
            <p className="gd-sa-kpi-note">{selected.terms ?? "One promotion per order (no stacking)."}</p>
          </div>
        </DetailDrawer>
      )}

      {showWizard && (
        <ModalDialog
          title="Create promotion wizard"
          description="Step-by-step Gebeta Admin offer creation with single-offer conflict checks."
          onClose={() => setShowWizard(false)}
          footer={
            <div style={{ display: "flex", gap: 8, width: "100%", justifyContent: "space-between" }}>
              <button className="gd-secondary" disabled={wizardStep === 0} onClick={() => setWizardStep((s) => Math.max(0, s - 1))}>Back</button>
              <div style={{ display: "flex", gap: 8 }}>
                {wizardStep < 4 ? (
                  <button className="gd-primary" onClick={() => setWizardStep((s) => Math.min(4, s + 1))}>Next</button>
                ) : (
                  <>
                    <button
                      className="gd-secondary"
                      onClick={() => {
                        mutation.mutate({
                          resource: "promotions",
                          action: "create",
                          name: code,
                          amount,
                          shopId: vendorId,
                          payload: { name, title, description, terms, type: promoType, funding, platformSharePct, minimum, maxDiscount, budget, target, limit, perCustomerLimit, couponRequired, startsAt: `${startsAt}T00:00:00.000Z`, endsAt: `${endsAt}T23:59:59.000Z`, status: "draft" },
                        });
                        setShowWizard(false);
                      }}
                    >
                      Save draft
                    </button>
                    <button
                      className="gd-primary"
                      onClick={() => {
                        mutation.mutate({
                          resource: "promotions",
                          action: "create",
                          name: code,
                          amount,
                          shopId: vendorId,
                          payload: { name, title, description, terms, type: promoType, funding, platformSharePct, minimum, maxDiscount, budget, target, limit, perCustomerLimit, couponRequired, startsAt: `${startsAt}T00:00:00.000Z`, endsAt: `${endsAt}T23:59:59.000Z`, status: "active" },
                        });
                        setShowWizard(false);
                      }}
                    >
                      Publish (demo)
                    </button>
                  </>
                )}
              </div>
            </div>
          }
        >
          <div className="gd-sa-form-stack">
            <StepProgress
              currentStep={wizardStep}
              steps={["Basic info", "Discount", "Audience", "Limits", "Review"]}
            />
            {wizardStep === 0 && (
              <>
                <div className="gd-sa-form-grid">
                  <label>Coupon / Promo code<input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="GEBETA15" /></label>
                  <label>Promotion type
                    <select value={promoType} onChange={(e) => {
                      const found = PROMOTION_TYPES.find((t) => t.id === e.target.value);
                      if (found) setPromoType(found.id);
                    }}>
                      {PROMOTION_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                    </select>
                  </label>
                </div>
                <label>Internal name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="December Weekend Campaign" /></label>
                <label>Customer-facing title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="15% off your next order" /></label>
                <label>Description / Terms<textarea value={terms} onChange={(e) => setTerms(e.target.value)} /></label>
              </>
            )}
            {wizardStep === 1 && (
              <div className="gd-sa-form-grid">
                <label>Discount value<input type="number" min={0} value={amount} onChange={(e) => setAmount(Number(e.target.value))} /></label>
                <label>Max discount cap (ETB)<input type="number" min={0} value={maxDiscount} onChange={(e) => setMaxDiscount(Number(e.target.value))} /></label>
                <label>Minimum order (ETB)<input type="number" min={0} value={minimum} onChange={(e) => setMinimum(Number(e.target.value))} /></label>
                <label>Budget cap (ETB)<input type="number" min={0} value={budget} onChange={(e) => setBudget(Number(e.target.value))} /></label>
                <label>Funding source
                  <select value={funding} onChange={(e) => setFunding(e.target.value === "business" || e.target.value === "shared" ? e.target.value : "platform")}>
                    <option value="platform">Platform-funded (Gebeta)</option>
                    <option value="business">Business-funded</option>
                    <option value="shared">Shared funding (explicit split)</option>
                  </select>
                </label>
                {funding === "shared" && (
                  <label>Gebeta share (%)
                    <input type="number" min={0} max={100} value={platformSharePct} onChange={(e) => setPlatformSharePct(Math.max(0, Math.min(100, Number(e.target.value))))} />
                    <small>Business share: {100 - platformSharePct}%</small>
                  </label>
                )}
                <label>Eligible business
                  <select value={vendorId} onChange={(e) => setVendorId(e.target.value)}>
                    <option value="platform">All businesses (platform-wide)</option>
                    {data.vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                  </select>
                </label>
              </div>
            )}
            {wizardStep === 2 && (
              <label>Target customer segment (reuses Customers module)
                <select value={target} onChange={(e) => setTarget(e.target.value)}>
                  {GROWTH_AUDIENCE_SEGMENTS.map((seg) => <option key={seg} value={seg}>{seg}</option>)}
                </select>
              </label>
            )}
            {wizardStep === 3 && (
              <div className="gd-sa-form-grid">
                <label>Total redemption limit<input type="number" min={1} value={limit} onChange={(e) => setLimit(Number(e.target.value))} /></label>
                <label>Per-customer limit<input type="number" min={1} value={perCustomerLimit} onChange={(e) => setPerCustomerLimit(Number(e.target.value))} /></label>
                <label>Starts<input type="date" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} /></label>
                <label>Ends<input type="date" min={startsAt} value={endsAt} onChange={(e) => setEndsAt(e.target.value)} /></label>
                <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input type="checkbox" checked={couponRequired} onChange={(e) => setCouponRequired(e.target.checked)} />
                  Require coupon code at checkout
                </label>
              </div>
            )}
            {wizardStep === 4 && (
              <div className="gd-sa-page-stack">
                <DetailList items={[
                  ["Code", code || "(missing)"],
                  ["Offer", `${promoType} · ${promoType === "percentage" ? `${amount}%` : formatPrice(amount)}`],
                  ["Funding", (() => {
                    const split = computePromotionFundingSplit(100, funding, platformSharePct);
                    return funding === "shared" ? `Shared (${split.platformPct}% Gebeta / ${split.businessPct}% business)` : `${funding}-funded`;
                  })()],
                  ["Audience", target],
                  ["Period", `${startsAt} → ${endsAt}`],
                  ["Limits", `${limit} total · ${perCustomerLimit}/customer`],
                ]} />
                {conflicts.length > 0 && (
                  <InlineNotice tone="warning" title={`${conflicts.length} overlapping promotion(s) detected`}>
                    <AlertTriangle size={14} /> Single-offer policy: customers cannot stack {code || "this offer"} with {conflicts.map((c) => c.id).join(", ")}.
                  </InlineNotice>
                )}
              </div>
            )}
          </div>
        </ModalDialog>
      )}

      {showCouponGen && (
        <ModalDialog
          title="Generate coupon codes"
          description="Create public reusable codes or unique batch codes."
          onClose={() => setShowCouponGen(false)}
          footer={
            <>
              <button className="gd-secondary" onClick={() => setShowCouponGen(false)}>Cancel</button>
              <button
                className="gd-primary"
                onClick={() => {
                  mutation.mutate({
                    resource: "promotions",
                    action: "update",
                    value: "coupon_generate",
                    payload: { promotionId: cpnPromoId, prefix: cpnPrefix, scope: cpnScope, count: cpnCount, usageLimit: cpnLimit, targetSegment: target },
                  });
                  setShowCouponGen(false);
                }}
              >
                Generate codes
              </button>
            </>
          }
        >
          <div className="gd-sa-form-stack">
            <label>Linked promotion
              <select value={cpnPromoId} onChange={(e) => setCpnPromoId(e.target.value)}>
                {data.promotions.map((p) => <option key={p.id} value={p.id}>{p.id}</option>)}
              </select>
            </label>
            <div className="gd-sa-form-grid">
              <label>Prefix / code<input value={cpnPrefix} onChange={(e) => setCpnPrefix(e.target.value.toUpperCase())} /></label>
              <label>Scope
                <select value={cpnScope} onChange={(e) => setCpnScope(e.target.value === "public" ? "public" : "unique")}>
                  <option value="unique">Unique batch codes</option>
                  <option value="public">Single public code</option>
                </select>
              </label>
              {cpnScope === "unique" && <label>Count (1–20)<input type="number" min={1} max={20} value={cpnCount} onChange={(e) => setCpnCount(Number(e.target.value))} /></label>}
              <label>Usage limit/code<input type="number" min={1} value={cpnLimit} onChange={(e) => setCpnLimit(Number(e.target.value))} /></label>
            </div>
          </div>
        </ModalDialog>
      )}
    </div>
  );
}
