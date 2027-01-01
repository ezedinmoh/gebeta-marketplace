"use client";
import { useMemo, useState } from "react";
import { useNavigate } from "@/lib/navigation";
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  Filter,
  Package,
  Plus,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import type { Product } from "@/lib/catalog";
import { formatPrice } from "@/lib/catalog";
import { getEffectiveBranches } from "@/services/dashboard/business-rules";
import {
  CATALOG_CATEGORIES,
  canPermanentlyDeleteProduct,
  computeCatalogKpis,
  defaultCatalogFilters,
  filterCatalogProducts,
  getBranchAvailabilitySummary,
  getEffectiveMenus,
  getProductAvailabilityLabel,
  getPublicationStatus,
  type CatalogFilters,
} from "@/services/dashboard/catalog-rules";
import { useDashboardMutation, useDashboardRefresh } from "../hooks";
import { CatalogBranchAvailabilityDrawer } from "./catalog-branch-drawer";
import { CatalogProductEditorDrawer, CatalogQuickViewDrawer } from "./catalog-product-editor";
import { CatalogBulkTab } from "./catalog-tab-bulk";
import { CatalogCategoriesTab } from "./catalog-tab-categories";
import { CatalogHealthTab } from "./catalog-tab-health";
import { CatalogMenusTab } from "./catalog-tab-menus";
import { ActionMenu } from "./controls";
import { DataTable } from "./data-table";
import { csvCell } from "./hooks";
import { dateLabel, type SuperAdminPageProps } from "./page-utils";
import { ConfirmDialog, MetricCard, PageHeader, Status } from "./ui";

const TABS = [
  { id: "products", label: "All Products" },
  { id: "menus", label: "Menus & Collections" },
  { id: "categories", label: "Categories & Classification" },
  { id: "bulk", label: "Bulk Operations" },
  { id: "health", label: "Catalog Health" },
] as const;

export function SuperAdminCatalogPage({ data, section }: SuperAdminPageProps) {
  const navigate = useNavigate();
  const mutation = useDashboardMutation();
  const refresh = useDashboardRefresh();

  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>(
    section === "editor" ? "products" : "products",
  );
  const [filters, setFilters] = useState<CatalogFilters>(() => defaultCatalogFilters());
  const [showFilters, setShowFilters] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [quickId, setQuickId] = useState<string | null>(null);
  const [editorState, setEditorState] = useState<{ open: boolean; product?: Product }>({
    open: section === "editor",
  });
  const [branchProductId, setBranchProductId] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const menus = useMemo(
    () => getEffectiveMenus(data.superAdmin?.menus, data.vendors, data.products),
    [data.superAdmin?.menus, data.vendors, data.products],
  );
  const kpis = useMemo(
    () => computeCatalogKpis(data.products, data.vendors, menus),
    [data.products, data.vendors, menus],
  );
  const filtered = useMemo(
    () => filterCatalogProducts(data.products, data.vendors, filters),
    [data.products, data.vendors, filters],
  );

  const allBranches = useMemo(
    () => data.vendors.flatMap((v) => getEffectiveBranches(v).map((b) => ({ ...b, vendorName: v.name }))),
    [data.vendors],
  );

  const quickProduct = quickId ? data.products.find((p) => p.id === quickId) ?? null : null;
  const branchProduct = branchProductId ? data.products.find((p) => p.id === branchProductId) ?? null : null;
  const branchVendor = branchProduct ? data.vendors.find((v) => v.id === branchProduct.vendorId) : undefined;

  function exportCsv(rows: Product[]) {
    const header = ["ID", "Name", "Business", "Category", "Price (ETB)", "Availability", "Publication", "Branches Available", "SKU"];
    const body = rows.map((p) => {
      const v = data.vendors.find((item) => item.id === p.vendorId);
      const bs = getBranchAvailabilitySummary(p, v);
      return [
        p.id,
        p.name,
        v?.name ?? p.vendorId,
        p.category,
        p.price,
        getProductAvailabilityLabel(p),
        getPublicationStatus(p),
        `${bs.available}/${bs.total}`,
        p.sku ?? "",
      ];
    });
    const url = URL.createObjectURL(
      new Blob([[header, ...body].map((r) => r.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "gebeta-catalog.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} product(s) (demo CSV)`);
  }

  return (
    <div className="gd-sa-page-stack">
      <PageHeader
        eyebrow="MARKETPLACE CATALOG"
        title="Products & Menus"
        description="Centralized catalog management across every Gebeta business and branch."
        actions={
          <div className="gd-sa-ov-toolbar">
            <button type="button" className="gd-secondary" disabled={refresh.isPending} onClick={() => void refresh.mutateAsync()}>
              <RefreshCw size={15} aria-hidden="true" /> Refresh
            </button>
            <button type="button" className="gd-secondary" onClick={() => exportCsv(filtered)}>
              <Download size={15} aria-hidden="true" /> Export
            </button>
            <button type="button" className="gd-primary" onClick={() => setEditorState({ open: true })}>
              <Plus size={15} aria-hidden="true" /> Add product
            </button>
          </div>
        }
      />

      {/* 4 Main KPI Cards */}
      <div className="gd-sa-grid-4">
        <MetricCard label="Total products" value={kpis.total} icon={Package} tone="plum" detail={`${kpis.businessesWithProducts} businesses · ${kpis.activeBranches} active branches`} />
        <MetricCard label="Available products" value={kpis.available} icon={CheckCircle2} tone="green" detail={`${kpis.featured} featured`} />
        <MetricCard label="Unavailable / hidden" value={kpis.unavailable} icon={Archive} tone="blue" detail={`${kpis.archived} archived`} />
        <MetricCard label="Needs attention" value={kpis.needsAttention} icon={AlertTriangle} tone="orange" detail={`${kpis.totalMenuCategories} menu cats · ${kpis.totalVariants} variants`} />
      </div>

      {/* 5 Internal Tabs */}
      <nav className="gd-sa-tabs gd-sa-tabs-wrap" aria-label="Catalog sections">
        {TABS.map((t) => (
          <button type="button" key={t.id} className={tab === t.id ? "active" : ""} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>

      {tab === "products" && (
        <>
          <div className="gd-sa-biz-toolbar">
            <input
              aria-label="Search marketplace catalog"
              placeholder="Search name, ID, business, branch, category, SKU, description..."
              value={filters.q}
              onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
            />
            <button type="button" className="gd-secondary" aria-expanded={showFilters} onClick={() => setShowFilters((s) => !s)}>
              <Filter size={14} aria-hidden="true" /> Filters
            </button>
            {(filters.q || filters.businessId !== "all" || filters.category !== "all" || filters.publication !== "all" || filters.availability !== "all") && (
              <button type="button" className="gd-text-btn" onClick={() => setFilters(defaultCatalogFilters())}>Clear filters</button>
            )}
          </div>

          {showFilters && (
            <div className="gd-sa-biz-filters">
              <label>Business
                <select value={filters.businessId} onChange={(e) => setFilters((f) => ({ ...f, businessId: e.target.value }))}>
                  <option value="all">All businesses</option>
                  {data.vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
              </label>
              <label>Branch (available at)
                <select value={filters.branchId} onChange={(e) => setFilters((f) => ({ ...f, branchId: e.target.value }))}>
                  <option value="all">All branches</option>
                  {allBranches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </label>
              <label>Category
                <select value={filters.category} onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}>
                  <option value="all">All categories</option>
                  {CATALOG_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label>Availability
                <select
                  value={filters.availability}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === "all" || v === "available" || v === "unavailable" || v === "temporarily_unavailable" || v === "out_of_stock") setFilters((f) => ({ ...f, availability: v }));
                  }}
                >
                  <option value="all">All</option>
                  <option value="available">Available</option>
                  <option value="unavailable">Unavailable</option>
                  <option value="temporarily_unavailable">Temp. unavailable</option>
                  <option value="out_of_stock">Out of stock</option>
                </select>
              </label>
              <label>Publication
                <select
                  value={filters.publication}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === "all" || v === "draft" || v === "published" || v === "hidden" || v === "archived") setFilters((f) => ({ ...f, publication: v }));
                  }}
                >
                  <option value="all">All</option>
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="hidden">Hidden</option>
                  <option value="archived">Archived</option>
                </select>
              </label>
              <label>Min price<input type="number" min={0} value={filters.minPrice} onChange={(e) => setFilters((f) => ({ ...f, minPrice: e.target.value }))} /></label>
              <label>Max price<input type="number" min={0} value={filters.maxPrice} onChange={(e) => setFilters((f) => ({ ...f, maxPrice: e.target.value }))} /></label>
              <label>Featured
                <select value={filters.featured} onChange={(e) => setFilters((f) => ({ ...f, featured: e.target.value === "yes" ? "yes" : e.target.value === "no" ? "no" : "all" }))}>
                  <option value="all">All</option><option value="yes">Featured only</option><option value="no">Not featured</option>
                </select>
              </label>
            </div>
          )}

          <DataTable
            rows={filtered}
            viewKey="catalog-v2"
            getId={(p) => p.id}
            onRowClick={(p) => void navigate({ to: `/dashboard/catalog/${p.id}` as "/dashboard/catalog" })}
            bulkActions={[
              {
                label: "Send to Bulk Operations",
                onRun: (rows) => {
                  setSelectedIds(rows.map((r) => r.id));
                  setTab("bulk");
                },
              },
              { label: "Export selected", onRun: (rows) => exportCsv(rows) },
            ]}
            columns={[
              {
                id: "product",
                label: "Product",
                sortValue: (p) => p.name,
                render: (p) => (
                  <div className="gd-sa-table-person">
                    <img className="gd-thumb" src={p.image} alt="" />
                    <span><strong>{p.name}</strong><small>{p.id}</small></span>
                  </div>
                ),
              },
              {
                id: "business",
                label: "Business",
                sortValue: (p) => data.vendors.find((v) => v.id === p.vendorId)?.name ?? "",
                render: (p) => data.vendors.find((v) => v.id === p.vendorId)?.name ?? p.vendorId,
              },
              {
                id: "branches",
                label: "Branches",
                align: "right",
                render: (p) => {
                  const s = getBranchAvailabilitySummary(p, data.vendors.find((v) => v.id === p.vendorId));
                  return `${s.available}/${s.total}`;
                },
              },
              { id: "category", label: "Category", sortValue: (p) => p.category, render: (p) => p.category },
              { id: "price", label: "Price", align: "right", sortValue: (p) => p.price, render: (p) => <strong>{formatPrice(p.price)}</strong> },
              { id: "availability", label: "Availability", render: (p) => <Status domain="content" value={getProductAvailabilityLabel(p)} /> },
              { id: "visibility", label: "Visibility", render: (p) => <Status domain="content" value={getPublicationStatus(p)} /> },
              { id: "updated", label: "Updated", render: (p) => (p.updatedAt ? dateLabel(p.updatedAt) : "Seeded") },
              {
                id: "actions",
                label: "Actions",
                render: (p) => {
                  const delCheck = canPermanentlyDeleteProduct(p, data.orders);
                  return (
                    <div onClick={(e) => e.stopPropagation()}>
                      <ActionMenu
                        label={`Actions for ${p.name}`}
                        items={[
                          { id: "view", label: "Quick view", onSelect: () => setQuickId(p.id) },
                          { id: "edit", label: "Edit product", onSelect: () => setEditorState({ open: true, product: p }) },
                          { id: "full", label: "Open full editor", onSelect: () => void navigate({ to: "/dashboard/products/$id", params: { id: p.id } }) },
                          { id: "branch", label: "Branch availability", onSelect: () => setBranchProductId(p.id) },
                          { id: "dup", label: "Duplicate", onSelect: () => void mutation.mutateAsync({ resource: "products", action: "update", id: p.id, value: "duplicate" }) },
                          { id: "pub", label: getPublicationStatus(p) === "published" ? "Hide product" : "Publish product", onSelect: () => void mutation.mutateAsync({ resource: "products", action: "update", id: p.id, value: "publish" }) },
                          { id: "feat", label: p.featured ? "Unfeature" : "Feature", onSelect: () => void mutation.mutateAsync({ resource: "products", action: "update", id: p.id, value: "feature" }) },
                          { id: "arch", label: getPublicationStatus(p) === "archived" ? "Restore" : "Archive", onSelect: () => setArchiveTarget(p) },
                          ...(delCheck.allowed
                            ? [{ id: "del", label: "Delete permanently", destructive: true, onSelect: () => setDeleteTarget(p) }]
                            : []),
                        ]}
                      />
                    </div>
                  );
                },
              },
            ]}
          />
        </>
      )}

      {tab === "menus" && <CatalogMenusTab data={data} />}
      {tab === "categories" && <CatalogCategoriesTab data={data} />}
      {tab === "bulk" && <CatalogBulkTab data={data} selectedIds={selectedIds} onExportFiltered={() => exportCsv(filtered)} />}
      {tab === "health" && <CatalogHealthTab data={data} />}

      {quickProduct && (
        <CatalogQuickViewDrawer
          product={quickProduct}
          vendor={data.vendors.find((v) => v.id === quickProduct.vendorId)}
          orders={data.orders}
          onClose={() => setQuickId(null)}
          onEdit={() => { setEditorState({ open: true, product: quickProduct }); setQuickId(null); }}
          onBranches={() => { setBranchProductId(quickProduct.id); setQuickId(null); }}
        />
      )}
      {editorState.open && (
        <CatalogProductEditorDrawer
          vendors={data.vendors}
          {...(editorState.product ? { product: editorState.product } : {})}
          onClose={() => setEditorState({ open: false })}
        />
      )}
      {branchProduct && branchVendor && (
        <CatalogBranchAvailabilityDrawer
          product={branchProduct}
          vendor={branchVendor}
          onClose={() => setBranchProductId(null)}
        />
      )}
      {archiveTarget && (
        <ConfirmDialog
          title={`${getPublicationStatus(archiveTarget) === "archived" ? "Restore" : "Archive"} "${archiveTarget.name}"?`}
          description="Archiving preserves historical orders and can be restored later."
          confirmLabel={getPublicationStatus(archiveTarget) === "archived" ? "Restore" : "Archive"}
          onClose={() => setArchiveTarget(null)}
          onConfirm={() => {
            void mutation.mutateAsync({ resource: "products", action: "update", id: archiveTarget.id, value: getPublicationStatus(archiveTarget) === "archived" ? "restore" : "archive" });
            setArchiveTarget(null);
          }}
        />
      )}
      {deleteTarget && (
        <ConfirmDialog
          title={`Permanently delete "${deleteTarget.name}"?`}
          description="This item has no historical order references and will be permanently removed from the demo catalog."
          confirmLabel="Delete permanently"
          destructive
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => {
            void mutation.mutateAsync({ resource: "products", action: "delete", id: deleteTarget.id, value: "delete" });
            setDeleteTarget(null);
          }}
        />
      )}
    </div>
  );
}
