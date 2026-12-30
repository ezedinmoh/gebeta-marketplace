import { useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { formatPrice, type Product } from "@/lib/catalog";
import {
  previewBulkCatalogChange,
  type BulkPreviewItem,
} from "@/services/dashboard/business-catalog-owner-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import type { BusinessMenu } from "@/services/dashboard/types";
import { useDashboardMutation } from "./hooks";
import { csvCell } from "./super-admin/hooks";
import { Badge, Empty, Panel } from "./shared";

type BranchRef = { id: string; name: string };
type SalesRow = { product: Product; units: number; revenue: number; byBranch: Record<string, { units: number; revenue: number }> };

export function OwnerMenusPanel({ menus, products, branches }: { menus: BusinessMenu[]; products: Product[]; branches: BranchRef[] }) {
  const mutation = useDashboardMutation();
  return (
    <div className="gd-bb-stack">
      <p className="gd-bb-note">Global menus are defined by Gebeta admins. Toggle which menus appear at each of your branches.</p>
      {menus.length ? (
        <div className="gd-bb-branch-cards">
          {menus.map((menu) => {
            const count = menu.categories.reduce((s, c) => s + c.productIds.filter((pid) => products.some((p) => p.id === pid)).length, 0);
            return (
              <article className="gd-bb-branch-card" key={menu.id}>
                <div className="gd-bb-branch-top">
                  <div>
                    <h3>{menu.name}</h3>
                    <small>{menu.schedule} · {count} assigned product(s)</small>
                  </div>
                  <Badge status={menu.status} />
                </div>
                <div className="gd-bb-meta-list">
                  {branches.map((b) => {
                    const active = menu.branchIds.includes(b.id);
                    return (
                      <div className="gd-bb-meta-row" key={b.id}>
                        <span>{b.name}</span>
                        <button
                          type="button"
                          className="gd-secondary"
                          onClick={() => mutation.mutate({ resource: "products", action: "update", id: menu.id, value: "owner_menu_branch_toggle", payload: { menuId: menu.id, branchId: b.id } })}
                        >
                          {active ? "Enabled — Hide" : "Hidden — Enable"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <Empty text="No global menus currently contain your assigned products." />
      )}
    </div>
  );
}

export function OwnerBulkPanel({ products, branches }: { products: Product[]; branches: BranchRef[] }) {
  const mutation = useDashboardMutation();
  const [selectedProdIds, setSelectedProdIds] = useState<Set<string>>(new Set());
  const [selectedBranchIds, setSelectedBranchIds] = useState<Set<string>>(() => new Set(branches.map((b) => b.id)));
  const [operation, setOperation] = useState<"enable" | "disable" | "set_price" | "reset_price">("enable");
  const [price, setPrice] = useState("");
  const [preview, setPreview] = useState<BulkPreviewItem[] | null>(null);

  const categories = [...new Set(products.map((p) => p.category))];

  function toggleSet(set: Set<string>, id: string, setter: (next: Set<string>) => void) {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setter(next);
    setPreview(null);
  }

  function selectCategory(cat: string) {
    const next = new Set(selectedProdIds);
    products.filter((p) => p.category === cat).forEach((p) => next.add(p.id));
    setSelectedProdIds(next);
    setPreview(null);
  }

  function runPreview() {
    setPreview(
      previewBulkCatalogChange({
        products: products.filter((p) => selectedProdIds.has(p.id)),
        branches: branches.filter((b) => selectedBranchIds.has(b.id)),
        operation,
        ...(price ? { price: Number(price) } : {}),
      }),
    );
  }

  function confirmApply() {
    mutation.mutate(
      {
        resource: "products",
        action: "update",
        value: "owner_bulk_apply",
        payload: {
          productIds: [...selectedProdIds].join(","),
          branchIds: [...selectedBranchIds].join(","),
          operation,
          ...(price ? { price: Number(price) } : {}),
        },
      },
      { onSuccess: () => setPreview(null) },
    );
  }

  return (
    <Panel title="Bulk operations across branches">
      <div className="gd-bb-grid-2">
        <div>
          <div className="gd-bo-subhead">1. Select products ({selectedProdIds.size})</div>
          <div className="gd-bb-pills" style={{ marginBottom: 8 }}>
            {categories.map((cat) => (
              <button key={cat} type="button" className="gd-secondary" onClick={() => selectCategory(cat)}>+ {cat}</button>
            ))}
            <button type="button" className="gd-secondary" onClick={() => { setSelectedProdIds(new Set()); setPreview(null); }}>Clear</button>
          </div>
          <div className="gd-bb-meta-list" style={{ maxHeight: 240, overflowY: "auto" }}>
            {products.map((p) => (
              <label key={p.id} className="gd-bb-meta-row" style={{ cursor: "pointer" }}>
                <span><input type="checkbox" checked={selectedProdIds.has(p.id)} onChange={() => toggleSet(selectedProdIds, p.id, setSelectedProdIds)} /> {p.name}</span>
                <small>{formatPrice(p.price)}</small>
              </label>
            ))}
          </div>
        </div>
        <div className="gd-bb-form">
          <div className="gd-bo-subhead">2. Select branches ({selectedBranchIds.size})</div>
          {branches.map((b) => (
            <label key={b.id} className="gd-bb-meta-row" style={{ cursor: "pointer" }}>
              <span><input type="checkbox" checked={selectedBranchIds.has(b.id)} onChange={() => toggleSet(selectedBranchIds, b.id, setSelectedBranchIds)} /> {b.name}</span>
            </label>
          ))}
          <div className="gd-bo-subhead">3. Operation</div>
          <select value={operation} onChange={(e) => { setOperation(e.target.value as typeof operation); setPreview(null); }} aria-label="Bulk operation">
            <option value="enable">Enable availability</option>
            <option value="disable">Disable availability</option>
            <option value="set_price">Apply branch price override</option>
            <option value="reset_price">Reset to global price</option>
          </select>
          {operation === "set_price" && (
            <input type="number" value={price} onChange={(e) => { setPrice(e.target.value); setPreview(null); }} placeholder="Override price (ETB)" />
          )}
          <div className="gd-bb-card-actions">
            <button type="button" className="gd-secondary" disabled={!selectedProdIds.size || !selectedBranchIds.size} onClick={runPreview}>Preview changes</button>
            <button type="button" className="gd-primary" disabled={!preview || !preview.some((i) => i.status === "apply")} onClick={confirmApply}>Confirm & apply</button>
          </div>
        </div>
      </div>

      {preview && (
        <div style={{ marginTop: 14 }}>
          <div className="gd-bo-subhead">Preview ({preview.filter((i) => i.status === "apply").length} apply · {preview.filter((i) => i.status === "skip").length} skipped)</div>
          <div className="gd-bb-table-wrap">
            <table className="gd-bb-table">
              <thead><tr><th>Product</th><th>Branch</th><th>Action</th><th>Result</th></tr></thead>
              <tbody>
                {preview.slice(0, 40).map((item) => (
                  <tr key={`${item.productId}-${item.branchId}`}>
                    <td>{item.productName}</td>
                    <td>{item.branchName}</td>
                    <td><Badge status={item.status} /></td>
                    <td>{item.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Panel>
  );
}

export function OwnerPerformancePanel({ sales, branches }: { sales: SalesRow[]; branches: BranchRef[] }) {
  function exportPerf() {
    const header = ["Product", "Category", "Units Sold", "Revenue (ETB)", ...branches.map((b) => `${b.name} Units`)];
    const body = sales.map((s) => [s.product.name, s.product.category, s.units, s.revenue, ...branches.map((b) => s.byBranch[b.id]?.units ?? 0)]);
    const url = URL.createObjectURL(new Blob([[header, ...body].map((row) => row.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "gebeta-product-performance.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${body.length} product row(s) (CSV)`);
  }

  return (
    <Panel title="Product performance (delivered orders only)" action={<button type="button" className="gd-secondary" onClick={exportPerf}><Download size={14} aria-hidden="true" /> Export CSV</button>}>
      <div className="gd-bb-table-wrap">
        <table className="gd-bb-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th>Units sold</th>
              <th>Revenue</th>
              {branches.map((b) => <th key={b.id}>{b.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {sales.toSorted((a, b) => b.revenue - a.revenue).map((row) => (
              <tr key={row.product.id}>
                <td><strong>{row.product.name}</strong></td>
                <td>{row.product.category}</td>
                <td>{row.units}</td>
                <td>{formatPrice(row.revenue)}</td>
                {branches.map((b) => <td key={b.id}>{row.byBranch[b.id]?.units ?? 0} units</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="gd-bb-note" style={{ marginTop: 8 }}>Cancelled orders are strictly excluded from product sales metrics.</p>
    </Panel>
  );
}

export function OwnerCatalogRequestsPanel({ data }: { data: DashboardData }) {
  const mutation = useDashboardMutation();
  const [reqType, setReqType] = useState("new_product");
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");

  const requests = data.supportTickets.filter((t) => (t.tags ?? []).includes("catalog-request") || t.subject.startsWith("[Catalog Request]"));

  function submit() {
    mutation.mutate(
      { resource: "products", action: "update", value: "owner_catalog_request", name: title, message: detail, payload: { requestType: reqType } },
      { onSuccess: () => { setTitle(""); setDetail(""); } },
    );
  }

  return (
    <div className="gd-bb-grid-2">
      <Panel title="Submit catalog change request">
        <div className="gd-bb-form">
          <label className="gd-bb-field">
            Request type
            <select value={reqType} onChange={(e) => setReqType(e.target.value)}>
              <option value="new_product">New product addition</option>
              <option value="info_correction">Product information correction</option>
              <option value="image_update">Product image update</option>
              <option value="category_change">Category change</option>
              <option value="menu_change">Menu addition / change</option>
            </select>
          </label>
          <label className="gd-bb-field">Title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Add Double Truffle Burger" /></label>
          <label className="gd-bb-field">Details<textarea value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="Suggested price, description, category..." /></label>
          <button type="button" className="gd-primary" onClick={submit}>Submit request to Gebeta</button>
          <p className="gd-bb-note">Approved requests are applied to the global catalog by Gebeta administrators.</p>
        </div>
      </Panel>
      <Panel title={`Your requests (${requests.length})`}>
        {requests.length ? (
          <div className="gd-bb-meta-list">
            {requests.map((req) => (
              <div className="gd-bb-meta-row" key={req.id}>
                <span><strong>{req.subject.replace("[Catalog Request] ", "")}</strong><br /><small>{new Date(req.date).toLocaleDateString()}</small></span>
                <Badge status={req.status} />
              </div>
            ))}
          </div>
        ) : <Empty text="No catalog change requests submitted yet." />}
      </Panel>
    </div>
  );
}
