import { useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { formatPrice, type Product, type Vendor } from "@/lib/catalog";
import {
  OWNER_PROMO_TYPES,
  type computeOwnerPromoMetrics,
} from "@/services/dashboard/business-promo-owner-rules";
import { useDashboardMutation } from "./hooks";
import { csvCell } from "./super-admin/hooks";
import { Badge, Empty, Panel } from "./shared";

type BranchRef = { id: string; name: string };
type PromoMetrics = ReturnType<typeof computeOwnerPromoMetrics>;

export function OwnerCreatePromoPanel({ vendor, branches, products, onCreated }: { vendor: Vendor | undefined; branches: BranchRef[]; products: Product[]; onCreated: () => void }) {
  const mutation = useDashboardMutation();
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [type, setType] = useState("percentage");
  const [amount, setAmount] = useState("15");
  const [minimum, setMinimum] = useState("200");
  const [funding, setFunding] = useState<"business" | "platform" | "shared">("business");
  const [limit, setLimit] = useState("100");
  const [startsAt, setStartsAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [endsAt, setEndsAt] = useState(() => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const [terms, setTerms] = useState("");
  const [selBranches, setSelBranches] = useState<string[]>([]);
  const [selProducts, setSelProducts] = useState<string[]>([]);

  function submit(submitNow: boolean) {
    if (!vendor) return;
    mutation.mutate(
      {
        resource: "promotions",
        action: "create",
        shopId: vendor.id,
        value: "owner_create",
        payload: {
          name, description: desc, type, amount: Number(amount), minimum: Number(minimum), funding,
          limit: Number(limit), startsAt: `${startsAt}T00:00:00.000Z`, endsAt: `${endsAt}T23:59:59.000Z`,
          terms, branchIds: selBranches.join(","), productIds: selProducts.join(","), placement: "offer", submit: submitNow,
        },
      },
      { onSuccess: () => { setName(""); setDesc(""); setTerms(""); onCreated(); } },
    );
  }

  function toggle(arr: string[], id: string, setter: (n: string[]) => void) {
    setter(arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);
  }

  return (
    <Panel title="Create promotion request">
      <div className="gd-bb-form">
        <div className="gd-bb-form-grid">
          <label className="gd-bb-field">Promotion name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Weekend Smash 15% Off" /></label>
          <label className="gd-bb-field">
            Promotion type
            <select value={type} onChange={(e) => setType(e.target.value)}>
              {OWNER_PROMO_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </label>
          <label className="gd-bb-field">Discount value ({type === "percentage" ? "%" : "ETB"})<input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
          <label className="gd-bb-field">Minimum order (ETB)<input type="number" value={minimum} onChange={(e) => setMinimum(e.target.value)} /></label>
          <label className="gd-bb-field">
            Funding request
            <select value={funding} onChange={(e) => setFunding(e.target.value as typeof funding)}>
              <option value="business">Business-funded</option>
              <option value="shared">Shared funding (requires Gebeta approval)</option>
              <option value="platform">Platform-funded (requires Gebeta approval)</option>
            </select>
          </label>
          <label className="gd-bb-field">Usage limit<input type="number" value={limit} onChange={(e) => setLimit(e.target.value)} /></label>
          <label className="gd-bb-field">Start date<input type="date" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} /></label>
          <label className="gd-bb-field">End date<input type="date" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} /></label>
        </div>
        <label className="gd-bb-field">Description<textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Short customer-facing description..." /></label>
        <label className="gd-bb-field">Terms & conditions (optional)<input value={terms} onChange={(e) => setTerms(e.target.value)} /></label>
        <div>
          <div className="gd-bo-subhead">Applicable branches (leave empty = all branches)</div>
          <div className="gd-bb-pills">
            {branches.map((b) => (
              <button key={b.id} type="button" className={selBranches.includes(b.id) ? "gd-primary" : "gd-secondary"} onClick={() => toggle(selBranches, b.id, setSelBranches)}>{b.name}</button>
            ))}
          </div>
        </div>
        <div>
          <div className="gd-bo-subhead">Applicable products (optional)</div>
          <div className="gd-bb-pills">
            {products.slice(0, 10).map((p) => (
              <button key={p.id} type="button" className={selProducts.includes(p.id) ? "gd-primary" : "gd-secondary"} onClick={() => toggle(selProducts, p.id, setSelProducts)}>{p.name}</button>
            ))}
          </div>
        </div>
        <div className="gd-bb-card-actions">
          <button type="button" className="gd-primary" onClick={() => submit(true)}>Submit for Gebeta approval</button>
          <button type="button" className="gd-secondary" onClick={() => submit(false)}>Save as draft</button>
        </div>
        <p className="gd-bb-note">One promotion per order applies. Owners cannot self-approve discounts or claim platform funding without Gebeta approval (demo).</p>
      </div>
    </Panel>
  );
}

export function OwnerShopBannersPanel({ vendor, branches, rows }: { vendor: Vendor | undefined; branches: BranchRef[]; rows: PromoMetrics["rows"] }) {
  const mutation = useDashboardMutation();
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [cta, setCta] = useState("View promotion");
  const [branchId, setBranchId] = useState("all");
  const banners = rows.filter((r) => r.promo.placement === "shop_banner");

  function submitBanner() {
    if (!vendor) return;
    mutation.mutate(
      {
        resource: "promotions", action: "create", shopId: vendor.id, value: "owner_create",
        payload: { name: title, description: desc, placement: "shop_banner", ctaAction: cta, type: "product", amount: 0, branchIds: branchId === "all" ? "" : branchId, submit: true },
      },
      { onSuccess: () => { setTitle(""); setDesc(""); } },
    );
  }

  return (
    <div className="gd-bb-grid-2">
      <Panel title="Submit Shop page banner request">
        <div className="gd-bb-form">
          <label className="gd-bb-field">Banner title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Weekend Special — 15% Off" /></label>
          <label className="gd-bb-field">Short description<textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Displayed on your Shop page in the customer app..." /></label>
          <div className="gd-bb-form-grid">
            <label className="gd-bb-field">
              Customer action
              <select value={cta} onChange={(e) => setCta(e.target.value)}>
                <option value="View promotion">View promotion</option>
                <option value="Open a product">Open a product</option>
                <option value="Open a menu">Open a menu</option>
                <option value="Open a branch">Open a specific branch</option>
              </select>
            </label>
            <label className="gd-bb-field">
              Target branch
              <select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                <option value="all">All branches</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </label>
          </div>
          <button type="button" className="gd-primary" onClick={submitBanner}>Submit banner request</button>
          <p className="gd-bb-note">Global homepage banners are controlled by Gebeta admins. Shop page banners require approval before display.</p>
        </div>
      </Panel>
      <Panel title="Customer Shop page preview (concept)">
        <div style={{ border: "1px solid var(--gd-line)", borderRadius: 14, padding: 14, background: "var(--gd-bg)", display: "grid", gap: 8 }}>
          <strong style={{ fontSize: "0.95rem" }}>{vendor?.name ?? "Your Business"}</strong>
          <div style={{ padding: 14, borderRadius: 12, background: "var(--gd-plum)", color: "#fff" }}>
            <small style={{ opacity: 0.85 }}>Shop Page Banner Preview</small>
            <h3 style={{ margin: "4px 0" }}>{title || "Special Offer Banner"}</h3>
            <p style={{ margin: 0, fontSize: "0.82rem", opacity: 0.9 }}>{desc || "Your approved promotional message will appear here."}</p>
            <span style={{ display: "inline-block", marginTop: 8, padding: "4px 10px", borderRadius: 999, background: "rgba(255,255,255,0.2)", fontSize: "0.76rem" }}>{cta}</span>
          </div>
          {banners.length > 0 && (
            <div className="gd-bb-meta-list" style={{ marginTop: 6 }}>
              {banners.map((r) => (
                <div className="gd-bb-meta-row" key={r.promo.id}><span>{r.promo.name}</span><Badge status={r.status} /></div>
              ))}
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
}

export function OwnerFeaturedAndPerfPanels({ mode, vendor, products, rows }: { mode: "featured" | "performance" | "requests"; vendor: Vendor | undefined; products: Product[]; rows: PromoMetrics["rows"] }) {
  const mutation = useDashboardMutation();
  const [prodId, setProdId] = useState(products[0]?.id ?? "");
  const [orderNum, setOrderNum] = useState("1");
  const [resubmitName, setResubmitName] = useState<Record<string, string>>({});

  if (mode === "featured") {
    const featured = rows.filter((r) => r.promo.placement === "featured_product");
    return (
      <div className="gd-bb-grid-2">
        <Panel title="Request featured product visibility">
          <div className="gd-bb-form">
            <label className="gd-bb-field">
              Assigned product
              <select value={prodId} onChange={(e) => setProdId(e.target.value)}>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({formatPrice(p.price)})</option>)}
              </select>
            </label>
            <label className="gd-bb-field">Preferred display order<input type="number" min={1} max={20} value={orderNum} onChange={(e) => setOrderNum(e.target.value)} /></label>
            <button
              type="button"
              className="gd-primary"
              onClick={() => {
                const prod = products.find((p) => p.id === prodId);
                if (!vendor || !prod) return;
                mutation.mutate({
                  resource: "promotions", action: "create", shopId: vendor.id, value: "owner_create",
                  payload: { name: `Feature: ${prod.name}`, description: "Shop page featured placement", placement: "featured_product", productIds: prod.id, displayOrder: Number(orderNum) || 1, type: "product", amount: 0, submit: true },
                });
              }}
            >
              Submit featured request
            </button>
            <p className="gd-bb-note">Featured placement does not alter global product info, pricing, or availability.</p>
          </div>
        </Panel>
        <Panel title={`Featured product requests (${featured.length})`}>
          {featured.length ? (
            <div className="gd-bb-meta-list">
              {featured.map((r) => (
                <div className="gd-bb-meta-row" key={r.promo.id}><span><strong>{r.promo.name}</strong> · Order #{r.promo.displayOrder ?? 1}</span><Badge status={r.status} /></div>
              ))}
            </div>
          ) : <Empty text="No featured product requests submitted yet." />}
        </Panel>
      </div>
    );
  }

  if (mode === "performance") {
    function exportCsv() {
      const header = ["Promotion", "Status", "Impressions", "Views", "Clicks", "CTR %", "Orders", "Conv %", "Revenue (ETB)", "Discount Cost (ETB)"];
      const body = rows.map((r) => [r.promo.name ?? r.promo.id, r.status, r.impressions, r.views, r.clicks, r.ctr, r.orders, r.conversionRate, r.revenue, r.discountCost]);
      const url = URL.createObjectURL(new Blob([[header, ...body].map((row) => row.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a"); a.href = url; a.download = "gebeta-promotion-performance.csv"; a.click(); URL.revokeObjectURL(url);
      toast.success(`Exported ${body.length} promotion row(s) (CSV)`);
    }
    return (
      <Panel title="Promotion performance (demo attribution)" action={<button type="button" className="gd-secondary" onClick={exportCsv}><Download size={14} aria-hidden="true" /> Export CSV</button>}>
        {rows.length ? (
          <div className="gd-bb-table-wrap">
            <table className="gd-bb-table">
              <thead><tr><th>Promotion</th><th>Impr.</th><th>Views</th><th>Clicks</th><th>CTR</th><th>Orders</th><th>Conv.</th><th>Revenue</th><th>Cost</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.promo.id}>
                    <td><strong>{r.promo.name ?? r.promo.id}</strong></td>
                    <td>{r.impressions}</td><td>{r.views}</td><td>{r.clicks}</td><td>{r.ctr}%</td>
                    <td>{r.orders}</td><td>{r.conversionRate}%</td><td>{formatPrice(r.revenue)}</td><td>{formatPrice(r.discountCost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty text="No promotions available for analytics." />}
        <p className="gd-bb-note" style={{ marginTop: 8 }}>Illustrative demo attribution figures based on local redemptions — not guaranteed causation of every order.</p>
      </Panel>
    );
  }

  const reqs = rows.filter((r) => ["pending_approval", "rejected", "draft", "approved"].includes(r.status));
  return (
    <Panel title={`Promotion requests (${reqs.length})`}>
      {reqs.length ? (
        <div className="gd-bb-stack">
          {reqs.map((r) => (
            <div className="gd-bb-branch-card" key={r.promo.id}>
              <div className="gd-bb-branch-top">
                <div><h3>{r.promo.name ?? r.promo.id}</h3><small>Requested funding: {r.promo.requestedFunding ?? r.promo.funding ?? "business"}</small></div>
                <Badge status={r.status} />
              </div>
              {r.promo.adminFeedback && <div className="gd-bb-reject">Admin feedback: {r.promo.adminFeedback}</div>}
              {r.status === "rejected" && (
                <div className="gd-bb-card-actions">
                  <input value={resubmitName[r.promo.id] ?? r.promo.name ?? ""} onChange={(e) => setResubmitName((p) => ({ ...p, [r.promo.id]: e.target.value }))} style={{ minHeight: 34, padding: "0 10px", borderRadius: 8, border: "1px solid var(--gd-line)", background: "var(--gd-bg)", color: "var(--gd-ink)" }} />
                  <button type="button" className="gd-primary" onClick={() => mutation.mutate({ resource: "promotions", action: "update", id: r.promo.id, value: "owner_resubmit", payload: { name: resubmitName[r.promo.id] ?? r.promo.name ?? "" } })}>Resubmit</button>
                </div>
              )}
              {r.status === "draft" && (
                <button type="button" className="gd-primary" onClick={() => mutation.mutate({ resource: "promotions", action: "update", id: r.promo.id, value: "owner_submit" })}>Submit for approval</button>
              )}
            </div>
          ))}
        </div>
      ) : <Empty text="No pending or rejected promotion requests." />}
    </Panel>
  );
}
