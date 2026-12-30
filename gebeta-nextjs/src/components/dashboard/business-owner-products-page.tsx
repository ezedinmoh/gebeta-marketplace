import { useMemo, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { formatPrice, type Product } from "@/lib/catalog";
import {
  computeOwnerCatalogMetrics,
  countBranchesOffering,
  filterOwnerProducts,
  getBranchAvail,
  getBranchEffectivePrice,
  hasAnyPriceOverride,
  isGloballyLockedProduct,
  type BusinessProductsSection,
} from "@/services/dashboard/business-catalog-owner-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import {
  OwnerBulkPanel,
  OwnerCatalogRequestsPanel,
  OwnerMenusPanel,
  OwnerPerformancePanel,
} from "./business-owner-products-panels";
import { useDashboardMutation, useDashboardRefresh } from "./hooks";
import { Badge, DemoBadge, Empty, Panel } from "./shared";

const TABS: Array<{ id: BusinessProductsSection; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "all", label: "All Products" },
  { id: "menus", label: "Menus & Collections" },
  { id: "availability", label: "Branch Availability" },
  { id: "pricing", label: "Branch Pricing" },
  { id: "bulk", label: "Bulk Operations" },
  { id: "performance", label: "Performance" },
  { id: "requests", label: "Change Requests" },
];

export function BusinessOwnerProductsPage({ data }: { data: DashboardData }) {
  const refresh = useDashboardRefresh();
  const mutation = useDashboardMutation();
  const [nowMs] = useState(() => Date.now());
  const [tab, setTab] = useState<BusinessProductsSection>("overview");
  const [branchId, setBranchId] = useState("all");
  const [periodDays, setPeriodDays] = useState(30);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [menuId, setMenuId] = useState("all");
  const [availability, setAvailability] = useState<"all" | "available" | "unavailable">("all");
  const [overrideOnly, setOverrideOnly] = useState(false);
  const [sort, setSort] = useState<"name" | "price" | "sales" | "recent">("name");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});

  const metrics = useMemo(
    () =>
      computeOwnerCatalogMetrics({
        vendors: data.vendors,
        products: data.products,
        orders: data.orders,
        menus: data.businessMenus,
        branchId,
        periodDays,
        nowMs,
      }),
    [data, branchId, periodDays, nowMs],
  );

  const salesMap = useMemo(() => new Map(metrics.sales.map((s) => [s.product.id, s.revenue])), [metrics.sales]);
  const categories = useMemo(() => [...new Set(data.products.map((p) => p.category))], [data.products]);
  const filtered = useMemo(
    () =>
      filterOwnerProducts(data.products, metrics.menus, salesMap, {
        q, category, menuId, availability, branchId, overrideOnly, sort,
      }),
    [data.products, metrics.menus, salesMap, q, category, menuId, availability, branchId, overrideOnly, sort],
  );

  const selectedProduct: Product | undefined = selectedId ? data.products.find((p) => p.id === selectedId) : undefined;
  const branchRefs = metrics.branches.map((b) => ({ id: b.id, name: b.name }));

  function toggleAvail(product: Product, bId: string) {
    const cur = getBranchAvail(product, bId);
    const next = cur === "available" ? "unavailable" : "available";
    mutation.mutate({
      resource: "products",
      action: "update",
      id: product.id,
      value: "owner_avail_single",
      payload: { branchId: bId, availability: next },
    });
  }

  function savePrice(product: Product, bId: string) {
    const key = `${product.id}:${bId}`;
    const raw = priceDrafts[key];
    if (!raw) return;
    mutation.mutate({
      resource: "products",
      action: "update",
      id: product.id,
      value: "owner_price_set",
      payload: { branchId: bId, price: Number(raw) },
    });
  }

  function resetPrice(product: Product, bId: string) {
    mutation.mutate({
      resource: "products",
      action: "update",
      id: product.id,
      value: "owner_price_reset",
      payload: { branchId: bId },
    });
  }

  return (
    <div className="gd-bb-stack">
      <header className="gd-bb-header">
        <div>
          <span className="gd-eyebrow">BUSINESS OWNER · CATALOG</span>
          <h1>Products & Menus</h1>
          <p>Manage branch availability, permitted price overrides, and menu visibility across {metrics.branches.length} branch(es). Global catalog is Gebeta admin-owned.</p>
        </div>
        <div className="gd-bb-actions">
          <DemoBadge />
          <button type="button" className="gd-secondary" onClick={() => setTab("requests")}>Request change</button>
          <button type="button" className="gd-secondary" onClick={() => refresh.mutate()}>
            <RefreshCw size={14} aria-hidden="true" /> Refresh
          </button>
        </div>
      </header>

      <div className="gd-bb-tabs" role="tablist" aria-label="Products & Menus sections">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="gd-bb-stack">
          <div className="gd-bb-grid-4">
            <div className="gd-bb-stat"><span>Total products</span><strong>{metrics.totalProducts}</strong></div>
            <div className="gd-bb-stat"><span>Available</span><strong>{metrics.availableCount}</strong></div>
            <div className="gd-bb-stat"><span>Unavailable</span><strong>{metrics.unavailableCount}</strong></div>
            <div className="gd-bb-stat"><span>Price overrides</span><strong>{metrics.overrideCount}</strong></div>
            <div className="gd-bb-stat"><span>Total menus</span><strong>{metrics.totalMenus}</strong></div>
            <div className="gd-bb-stat"><span>Active menus</span><strong>{metrics.activeMenus}</strong></div>
            <div className="gd-bb-stat"><span>Partial coverage</span><strong>{metrics.partiallyUnavailable.length}</strong></div>
            <div className="gd-bb-stat"><span>Branches</span><strong>{metrics.branches.length}</strong></div>
          </div>

          <div className="gd-bb-grid-2">
            <Panel title="Best-selling products">
              {metrics.bestSellers.length ? (
                <div className="gd-bb-meta-list">
                  {metrics.bestSellers.map((s) => (
                    <div className="gd-bb-meta-row" key={s.product.id}>
                      <span><strong>{s.product.name}</strong> · {s.units} sold</span>
                      <strong>{formatPrice(s.revenue)}</strong>
                    </div>
                  ))}
                </div>
              ) : <Empty text="No completed sales yet." />}
            </Panel>
            <Panel title="Products needing attention">
              {metrics.partiallyUnavailable.length ? (
                <div className="gd-bb-meta-list">
                  {metrics.partiallyUnavailable.slice(0, 5).map((p) => (
                    <div className="gd-bb-meta-row" key={p.id}>
                      <span>{p.name}</span>
                      <button type="button" className="gd-secondary" onClick={() => setTab("availability")}>Review branches</button>
                    </div>
                  ))}
                </div>
              ) : <Empty text="All published products have consistent branch coverage." />}
            </Panel>
          </div>
        </div>
      )}

      {tab === "all" && (
        <div className="gd-bb-stack">
          <div className="gd-bo-ord-filters">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search product name..." />
            <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
              <option value="all">All categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={menuId} onChange={(e) => setMenuId(e.target.value)} aria-label="Menu">
              <option value="all">All menus</option>
              {metrics.menus.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            <select value={branchId} onChange={(e) => setBranchId(e.target.value)} aria-label="Branch">
              <option value="all">All Branches</option>
              {branchRefs.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <select value={availability} onChange={(e) => setAvailability(e.target.value as typeof availability)} aria-label="Availability">
              <option value="all">All statuses</option>
              <option value="available">Available</option>
              <option value="unavailable">Unavailable</option>
            </select>
            <label style={{ fontSize: "0.82rem", display: "inline-flex", alignItems: "center", gap: 4 }}>
              <input type="checkbox" checked={overrideOnly} onChange={(e) => setOverrideOnly(e.target.checked)} /> Overrides only
            </label>
            <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort">
              <option value="name">Name</option>
              <option value="price">Price</option>
              <option value="sales">Sales</option>
              <option value="recent">Recent updates</option>
            </select>
          </div>

          <Panel title={`Assigned products (${filtered.length})`}>
            {filtered.length ? (
              <div className="gd-bb-table-wrap">
                <table className="gd-bb-table">
                  <thead><tr><th>Product</th><th>Category</th><th>Default price</th><th>Coverage</th><th>Override</th><th>Status</th><th /></tr></thead>
                  <tbody>
                    {filtered.map((p) => {
                      const locked = isGloballyLockedProduct(p);
                      return (
                        <tr key={p.id}>
                          <td><strong>{p.name}</strong>{locked && <small style={{ display: "block", color: "var(--gd-red)" }}>Locked by Gebeta</small>}</td>
                          <td>{p.category}</td>
                          <td>{formatPrice(p.price)}</td>
                          <td>{countBranchesOffering(p, metrics.branchIds)}/{metrics.branchIds.length} branches</td>
                          <td>{hasAnyPriceOverride(p, branchId) ? "Custom" : "Global"}</td>
                          <td><Badge status={getBranchAvail(p, branchId)} /></td>
                          <td><button type="button" className="gd-secondary" onClick={() => setSelectedId(p.id)}>Manage</button></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : <Empty text="No products match the current filters." />}
          </Panel>
        </div>
      )}

      {tab === "menus" && <OwnerMenusPanel menus={metrics.menus} products={data.products} branches={branchRefs} />}

      {tab === "availability" && (
        <Panel title="Branch availability matrix">
          <div className="gd-bb-table-wrap">
            <table className="gd-bb-table">
              <thead><tr><th>Product</th>{branchRefs.map((b) => <th key={b.id}>{b.name}</th>)}<th>All</th></tr></thead>
              <tbody>
                {data.products.map((p) => {
                  const locked = isGloballyLockedProduct(p);
                  return (
                    <tr key={p.id}>
                      <td><strong>{p.name}</strong>{locked && <small style={{ display: "block", color: "var(--gd-red)" }}>Global lock</small>}</td>
                      {branchRefs.map((b) => {
                        const avail = getBranchAvail(p, b.id);
                        return (
                          <td key={b.id}>
                            <button type="button" className="gd-secondary" disabled={locked} onClick={() => toggleAvail(p, b.id)}>
                              {avail === "available" ? "Available" : "Unavailable"}
                            </button>
                          </td>
                        );
                      })}
                      <td>
                        <button
                          type="button"
                          className="gd-secondary"
                          disabled={locked}
                          onClick={() => mutation.mutate({ resource: "products", action: "update", id: p.id, value: "owner_avail_all", payload: { availability: "available" } })}
                        >
                          Enable all
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="gd-bb-note" style={{ marginTop: 8 }}>Global catalog status takes priority — products archived or hidden by Gebeta cannot be reactivated.</p>
        </Panel>
      )}

      {tab === "pricing" && (
        <Panel title="Branch pricing overrides">
          <div className="gd-bb-table-wrap">
            <table className="gd-bb-table">
              <thead><tr><th>Product</th><th>Global price</th>{branchRefs.map((b) => <th key={b.id}>{b.name}</th>)}</tr></thead>
              <tbody>
                {data.products.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.name}</strong></td>
                    <td>{formatPrice(p.price)}</td>
                    {branchRefs.map((b) => {
                      const eff = getBranchEffectivePrice(p, b.id);
                      const key = `${p.id}:${b.id}`;
                      const draft = priceDrafts[key] ?? (eff.isOverride ? String(eff.price) : "");
                      return (
                        <td key={b.id}>
                          <div style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                            <input
                              type="number"
                              style={{ width: 82, minHeight: 32, padding: "2px 6px", borderRadius: 8, border: "1px solid var(--gd-line)", background: "var(--gd-bg)", color: "var(--gd-ink)" }}
                              value={draft}
                              placeholder={String(p.price)}
                              onChange={(e) => setPriceDrafts((prev) => ({ ...prev, [key]: e.target.value }))}
                              aria-label={`${p.name} price at ${b.name}`}
                            />
                            <button type="button" className="gd-secondary" onClick={() => savePrice(p, b.id)}>Save</button>
                            {eff.isOverride && <button type="button" className="gd-secondary" onClick={() => resetPrice(p, b.id)}>Reset</button>}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="gd-bb-note" style={{ marginTop: 8 }}>Global default prices are read-only. Historical orders retain their original prices.</p>
        </Panel>
      )}

      {tab === "bulk" && <OwnerBulkPanel products={data.products} branches={branchRefs} />}

      {tab === "performance" && (
        <div className="gd-bb-stack">
          <div className="gd-bo-ord-filters">
            <select value={String(periodDays)} onChange={(e) => setPeriodDays(Number(e.target.value))} aria-label="Performance period">
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
              <option value="0">All time</option>
            </select>
          </div>
          <OwnerPerformancePanel sales={metrics.sales} branches={branchRefs} />
        </div>
      )}

      {tab === "requests" && <OwnerCatalogRequestsPanel data={data} />}

      {selectedProduct && (
        <div className="gd-bb-modal-backdrop" role="dialog" aria-modal="true" aria-label={selectedProduct.name}>
          <div className="gd-bb-drawer">
            <div className="gd-bb-drawer-head">
              <div><small className="gd-eyebrow">{selectedProduct.category} · READ-ONLY GLOBAL</small><h2>{selectedProduct.name}</h2></div>
              <button type="button" className="gd-secondary" onClick={() => setSelectedId(null)} aria-label="Close"><X size={16} aria-hidden="true" /></button>
            </div>
            <div className="gd-bb-drawer-body">
              <p>{selectedProduct.description}</p>
              <div className="gd-bb-meta-list">
                <div className="gd-bb-meta-row"><span>Global default price</span><strong>{formatPrice(selectedProduct.price)}</strong></div>
                <div className="gd-bb-meta-row"><span>Sales revenue (period)</span><strong>{formatPrice(salesMap.get(selectedProduct.id) ?? 0)}</strong></div>
              </div>
              <div className="gd-bo-subhead">Branch availability</div>
              {branchRefs.map((b) => (
                <div className="gd-bb-meta-row" key={b.id}>
                  <span>{b.name} · {formatPrice(getBranchEffectivePrice(selectedProduct, b.id).price)}</span>
                  <button type="button" className="gd-secondary" disabled={isGloballyLockedProduct(selectedProduct)} onClick={() => toggleAvail(selectedProduct, b.id)}>
                    {getBranchAvail(selectedProduct, b.id) === "available" ? "Available — Pause" : "Unavailable — Enable"}
                  </button>
                </div>
              ))}
              {(selectedProduct.editHistory ?? []).length > 0 && (
                <>
                  <div className="gd-bo-subhead">Recent changes</div>
                  <div className="gd-bb-meta-list">
                    {(selectedProduct.editHistory ?? []).slice(0, 6).map((h) => (
                      <div className="gd-bb-meta-row" key={h.id}><span>{h.summary}</span><small>{h.actor}</small></div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
