import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, Upload } from "lucide-react";
import type { Product, Vendor } from "@/lib/catalog";
import { formatPrice } from "@/lib/catalog";
import { getEffectiveBranches } from "@/services/dashboard/business-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import { useDashboardMutation } from "../hooks";
import { BusinessProductEditorDialog, BulkProductUpdateDialog } from "./business-product-dialogs";
import { ActionMenu, ModalDialog } from "./controls";
import { DataTable } from "./data-table";
import { ConfirmDialog, InlineNotice, LoadingButton, SectionPanel, Status } from "./ui";

export function BusinessProductsTab({
  vendor,
  data,
}: {
  vendor: Vendor;
  data: DashboardData;
}) {
  const mutation = useDashboardMutation();
  const products = useMemo(
    () => data.products.filter((p) => p.vendorId === vendor.id),
    [data.products, vendor.id],
  );
  const categories = vendor.menuCategories ?? [...new Set(products.map((p) => p.menuCategory || p.category))];

  const [newCategory, setNewCategory] = useState("");
  const [filterAvail, setFilterAvail] = useState("all");
  const [editor, setEditor] = useState<{ product?: Product; duplicateFrom?: Product } | null>(null);
  const [bulkIds, setBulkIds] = useState<string[] | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [importCsv, setImportCsv] = useState("Classic Tibs,420,Ethiopian\nFresh Papaya Juice,140,Juices");
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const branches = useMemo(() => getEffectiveBranches(vendor), [vendor]);

  async function runBulkImport() {
    const rows = importCsv
      .split("\n")
      .map((line) => line.split(",").map((c) => c.trim()))
      .filter(([n, p]) => Boolean(n && Number(p) > 0));
    for (const [n, p, cat] of rows) {
      await mutation.mutateAsync({
        resource: "businesses",
        action: "update",
        id: vendor.id,
        value: "product_save",
        name: n!,
        amount: Number(p),
        payload: { category: cat || "Ethiopian", availabilityState: "available" },
      });
    }
    setShowImport(false);
  }

  const visible = useMemo(
    () =>
      products.filter((p) => {
        if (filterAvail === "all") return true;
        const st = p.availabilityState ?? (p.available === false ? "unavailable" : "available");
        return st === filterAvail;
      }),
    [products, filterAvail],
  );

  const activeCount = products.filter((p) => p.available !== false && p.published !== false).length;
  const unavailCount = products.filter((p) => p.available === false).length;
  const outStockCount = products.filter((p) => p.availabilityState === "out_of_stock" || (p.trackStock && (p.stock ?? 0) <= 0)).length;
  const draftCount = products.filter((p) => p.published === false).length;
  const featuredCount = products.filter((p) => p.featured).length;

  async function manageCategory(mode: "add" | "remove" | "up" | "down", name: string) {
    if (!name.trim()) return;
    await mutation.mutateAsync({
      resource: "businesses",
      action: "update",
      id: vendor.id,
      value: "menu_category",
      payload: { mode, name: name.trim() },
    });
    if (mode === "add") setNewCategory("");
  }

  async function setAvailability(product: Product, next: string) {
    await mutation.mutateAsync({
      resource: "businesses",
      action: "update",
      id: vendor.id,
      value: "product_availability",
      payload: { productId: product.id, availabilityState: next },
    });
  }

  return (
    <div className="gd-sa-page-stack">
      <div className="gd-sa-mini-grid">
        <div className="gd-sa-mini-stat"><span>Total products</span><strong>{products.length}</strong></div>
        <div className="gd-sa-mini-stat"><span>Active</span><strong>{activeCount}</strong></div>
        <div className="gd-sa-mini-stat"><span>Unavailable</span><strong>{unavailCount}</strong></div>
        <div className="gd-sa-mini-stat"><span>Out of stock</span><strong>{outStockCount}</strong></div>
        <div className="gd-sa-mini-stat"><span>Draft / hidden</span><strong>{draftCount}</strong></div>
        <div className="gd-sa-mini-stat"><span>Featured</span><strong>{featuredCount}</strong></div>
      </div>

      {/* Menu organization */}
      <SectionPanel title="Menu sections" description="Create, reorder, or remove platform-managed menu categories.">
        <div className="gd-sa-inline-form">
          <input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="Add menu section (e.g. Specials)" />
          <button type="button" className="gd-secondary" disabled={!newCategory.trim() || mutation.isPending} onClick={() => void manageCategory("add", newCategory)}>
            <Plus size={14} aria-hidden="true" /> Add section
          </button>
        </div>
        <div className="gd-sa-cat-chips gd-sa-spacer-xs">
          {categories.map((cat) => (
            <div className="gd-sa-cat-chip" key={cat}>
              <span>{cat}</span>
              <button type="button" aria-label={`Move ${cat} up`} onClick={() => void manageCategory("up", cat)}><ArrowUp size={12} /></button>
              <button type="button" aria-label={`Move ${cat} down`} onClick={() => void manageCategory("down", cat)}><ArrowDown size={12} /></button>
              <button type="button" aria-label={`Remove ${cat}`} onClick={() => void manageCategory("remove", cat)}><Trash2 size={12} /></button>
            </div>
          ))}
        </div>
      </SectionPanel>

      {/* Catalog table */}
      <SectionPanel
        title="Product catalog"
        description="Platform-managed catalog. Updates reflect locally in the customer storefront demo."
        action={
          <div className="gd-sa-badge-row">
            <select aria-label="Filter product availability" value={filterAvail} onChange={(e) => setFilterAvail(e.target.value)}>
              <option value="all">All availability</option>
              <option value="available">Available</option>
              <option value="unavailable">Unavailable</option>
              <option value="temporarily_unavailable">Temp. unavailable</option>
              <option value="out_of_stock">Out of stock</option>
            </select>
            <button type="button" className="gd-secondary" onClick={() => setShowImport(true)}>
              <Upload size={14} aria-hidden="true" /> Bulk import
            </button>
            <button type="button" className="gd-primary" onClick={() => setEditor({})}>
              <Plus size={14} aria-hidden="true" /> Add product
            </button>
          </div>
        }
      >
        <DataTable
          rows={visible}
          viewKey={`biz-products-${vendor.id}`}
          getId={(p) => p.id}
          bulkActions={[
            { label: "Bulk update selected", onRun: (rows) => setBulkIds(rows.map((r) => r.id)) },
          ]}
          columns={[
            {
              id: "product",
              label: "Product",
              sortValue: (p) => p.name,
              render: (p) => (
                <div className="gd-sa-table-person">
                  <img className="gd-thumb" src={p.image} alt="" />
                  <span><strong>{p.name}</strong><small>{p.menuCategory || p.category}</small></span>
                </div>
              ),
            },
            { id: "category", label: "Category", sortValue: (p) => p.category, render: (p) => p.category },
            { id: "price", label: "Price", align: "right", sortValue: (p) => p.price, render: (p) => <strong>{formatPrice(p.price)}</strong> },
            {
              id: "availability",
              label: "Availability",
              render: (p) => (
                <Status
                  domain="content"
                  value={p.availabilityState ?? (p.available === false ? "unavailable" : "available")}
                />
              ),
            },
            {
              id: "stock",
              label: "Stock",
              render: (p) => (p.trackStock ? String(p.stock ?? 0) : "—"),
            },
            {
              id: "visibility",
              label: "Visibility",
              render: (p) => <Status domain="content" value={p.published === false ? "hidden" : "published"} />,
            },
            {
              id: "actions",
              label: "Actions",
              render: (p) => (
                <ActionMenu
                  label={`Actions for ${p.name}`}
                  items={[
                    { id: "edit", label: "Edit product", onSelect: () => setEditor({ product: p }) },
                    { id: "dup", label: "Duplicate product", onSelect: () => setEditor({ duplicateFrom: p }) },
                    { id: "avail", label: "Mark available", onSelect: () => void setAvailability(p, "available") },
                    { id: "temp", label: "Mark temp. unavailable", onSelect: () => void setAvailability(p, "temporarily_unavailable") },
                    { id: "oos", label: "Mark out of stock", onSelect: () => void setAvailability(p, "out_of_stock") },
                    { id: "del", label: "Delete product", destructive: true, onSelect: () => setDeleteTarget(p) },
                  ]}
                />
              ),
            },
          ]}
        />
      </SectionPanel>

      {editor && (
        <BusinessProductEditorDialog
          vendor={vendor}
          {...(editor.product ? { product: editor.product } : {})}
          {...(editor.duplicateFrom ? { duplicateFrom: editor.duplicateFrom } : {})}
          menuCategories={categories}
          onClose={() => setEditor(null)}
        />
      )}

      {bulkIds && (
        <BulkProductUpdateDialog vendor={vendor} ids={bulkIds} branches={branches} onClose={() => setBulkIds(null)} />
      )}

      {showImport && (
        <ModalDialog
          title="Bulk import products (demo CSV)"
          description="Paste one product per line: name, price, category."
          pending={mutation.isPending}
          onClose={() => setShowImport(false)}
          footer={
            <>
              <button type="button" className="gd-secondary" onClick={() => setShowImport(false)}>Cancel</button>
              <LoadingButton className="gd-primary" pending={mutation.isPending} onClick={() => void runBulkImport()}>
                Import rows
              </LoadingButton>
            </>
          }
        >
          <div className="gd-sa-form-stack">
            <textarea rows={6} value={importCsv} onChange={(e) => setImportCsv(e.target.value)} />
            <InlineNotice tone="info">Creates local demo catalog records only. No external file upload occurs.</InlineNotice>
          </div>
        </ModalDialog>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title={`Delete "${deleteTarget.name}"?`}
          description="Removes this item from the local demo catalog. Historical orders keep their line items."
          confirmLabel="Delete product"
          destructive
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => {
            void mutation.mutateAsync({
              resource: "businesses",
              action: "update",
              id: vendor.id,
              value: "product_delete",
              payload: { productId: deleteTarget.id },
            });
            setDeleteTarget(null);
          }}
        />
      )}
    </div>
  );
}
