import { useMemo, useState } from "react";
import { Plus, RefreshCw } from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import { collectOwnerBranches } from "@/services/dashboard/business-dashboard-metrics";
import {
  computeOwnerPromoMetrics,
  type OwnerPromoSection,
} from "@/services/dashboard/business-promo-owner-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import {
  OwnerCreatePromoPanel,
  OwnerFeaturedAndPerfPanels,
  OwnerShopBannersPanel,
} from "./business-owner-promotions-panels";
import { useDashboardMutation, useDashboardRefresh } from "./hooks";
import { Badge, DemoBadge, Empty, Panel } from "./shared";

const TABS: Array<{ id: OwnerPromoSection; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "my", label: "My Promotions" },
  { id: "create", label: "Create Promotion" },
  { id: "shop", label: "Shop Page Promotions" },
  { id: "featured", label: "Featured Products" },
  { id: "performance", label: "Performance" },
  { id: "requests", label: "Requests" },
];

export function BusinessOwnerPromotionsPage({ data }: { data: DashboardData }) {
  const refresh = useDashboardRefresh();
  const mutation = useDashboardMutation();
  const [nowMs] = useState(() => Date.now());
  const [tab, setTab] = useState<OwnerPromoSection>("overview");
  const [branchId, setBranchId] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const vendor = data.vendors[0];
  const branches = useMemo(() => collectOwnerBranches(data.vendors).map((b) => ({ id: b.id, name: b.name })), [data.vendors]);
  const metrics = useMemo(
    () => computeOwnerPromoMetrics(data.promotions, branchId, nowMs, statusFilter),
    [data.promotions, branchId, nowMs, statusFilter],
  );

  return (
    <div className="gd-bb-stack">
      <header className="gd-bb-header">
        <div>
          <span className="gd-eyebrow">BUSINESS OWNER · PROMOTIONS</span>
          <h1>Promotions</h1>
          <p>Promote your business, branches, and Shop page offers. Marketplace-wide placements & funding approvals remain Gebeta admin-controlled.</p>
        </div>
        <div className="gd-bb-actions">
          <DemoBadge />
          <button type="button" className="gd-primary" onClick={() => setTab("create")}>
            <Plus size={14} aria-hidden="true" /> Create promotion
          </button>
          <button type="button" className="gd-secondary" onClick={() => refresh.mutate()}>
            <RefreshCw size={14} aria-hidden="true" /> Refresh
          </button>
        </div>
      </header>

      <div className="gd-bb-tabs" role="tablist" aria-label="Promotions sections">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>

      <div className="gd-bo-ord-filters">
        <select value={branchId} onChange={(e) => setBranchId(e.target.value)} aria-label="Filter by branch">
          <option value="all">All Branches ({branches.length})</option>
          {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
          <option value="all">All statuses</option>
          <option value="draft">Draft</option>
          <option value="pending_approval">Pending approval</option>
          <option value="scheduled">Scheduled</option>
          <option value="active">Active</option>
          <option value="paused">Paused</option>
          <option value="completed">Completed</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {tab === "overview" && (
        <div className="gd-bb-stack">
          <div className="gd-bb-grid-4">
            <div className="gd-bb-stat"><span>Total promotions</span><strong>{metrics.kpis.total}</strong></div>
            <div className="gd-bb-stat"><span>Active</span><strong>{metrics.kpis.active}</strong></div>
            <div className="gd-bb-stat"><span>Pending approval</span><strong>{metrics.kpis.pendingApproval}</strong></div>
            <div className="gd-bb-stat"><span>Scheduled</span><strong>{metrics.kpis.scheduled}</strong></div>
            <div className="gd-bb-stat"><span>Completed / Rejected</span><strong>{metrics.kpis.completed} / {metrics.kpis.rejected}</strong></div>
            <div className="gd-bb-stat"><span>Total views</span><strong>{metrics.kpis.totalViews.toLocaleString()}</strong></div>
            <div className="gd-bb-stat"><span>Total clicks</span><strong>{metrics.kpis.totalClicks.toLocaleString()}</strong></div>
            <div className="gd-bb-stat"><span>Orders / Revenue</span><strong>{metrics.kpis.ordersGenerated} · {formatPrice(metrics.kpis.promotionRevenue)}</strong></div>
          </div>

          <Panel title="Top-performing offers">
            {metrics.topOffers.length ? (
              <div className="gd-bb-meta-list">
                {metrics.topOffers.map((r) => (
                  <div className="gd-bb-meta-row" key={r.promo.id}>
                    <span><strong>{r.promo.name ?? r.promo.id}</strong> · {r.orders} order(s)</span>
                    <strong>{formatPrice(r.revenue)}</strong>
                  </div>
                ))}
              </div>
            ) : <Empty text="No attributed promotion orders yet." />}
          </Panel>
        </div>
      )}

      {tab === "my" && (
        <Panel title={`My promotions (${metrics.rows.length})`}>
          {metrics.rows.length ? (
            <div className="gd-bb-table-wrap">
              <table className="gd-bb-table">
                <thead><tr><th>Promotion</th><th>Type</th><th>Dates</th><th>Status</th><th>Views / Clicks / Orders</th><th /></tr></thead>
                <tbody>
                  {metrics.rows.map((r) => (
                    <tr key={r.promo.id}>
                      <td><strong>{r.promo.name ?? r.promo.id}</strong></td>
                      <td>{r.promo.placement === "shop_banner" ? "Shop banner" : r.promo.placement === "featured_product" ? "Featured" : r.promo.type ?? "offer"}</td>
                      <td>{new Date(r.promo.startsAt).toLocaleDateString()} – {new Date(r.promo.endsAt).toLocaleDateString()}</td>
                      <td><Badge status={r.status} /></td>
                      <td>{r.views} / {r.clicks} / {r.orders}</td>
                      <td>
                        <div className="gd-bb-card-actions">
                          {r.status === "active" && <button type="button" className="gd-secondary" onClick={() => mutation.mutate({ resource: "promotions", action: "update", id: r.promo.id, value: "owner_pause" })}>Pause</button>}
                          {r.status === "paused" && <button type="button" className="gd-secondary" onClick={() => mutation.mutate({ resource: "promotions", action: "update", id: r.promo.id, value: "owner_resume" })}>Resume</button>}
                          {r.status === "draft" && <button type="button" className="gd-primary" onClick={() => mutation.mutate({ resource: "promotions", action: "update", id: r.promo.id, value: "owner_submit" })}>Submit</button>}
                          <button type="button" className="gd-secondary" onClick={() => mutation.mutate({ resource: "promotions", action: "update", id: r.promo.id, value: "owner_duplicate" })}>Duplicate</button>
                          {r.status !== "cancelled" && <button type="button" className="gd-secondary" onClick={() => mutation.mutate({ resource: "promotions", action: "update", id: r.promo.id, value: "owner_cancel" })}>Cancel</button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty text="No promotions found for this filter." />}
        </Panel>
      )}

      {tab === "create" && <OwnerCreatePromoPanel vendor={vendor} branches={branches} products={data.products} onCreated={() => setTab("requests")} />}
      {tab === "shop" && <OwnerShopBannersPanel vendor={vendor} branches={branches} rows={metrics.rows} />}
      {tab === "featured" && <OwnerFeaturedAndPerfPanels mode="featured" vendor={vendor} products={data.products} rows={metrics.rows} />}
      {tab === "performance" && <OwnerFeaturedAndPerfPanels mode="performance" vendor={vendor} products={data.products} rows={metrics.rows} />}
      {tab === "requests" && <OwnerFeaturedAndPerfPanels mode="requests" vendor={vendor} products={data.products} rows={metrics.rows} />}
    </div>
  );
}
