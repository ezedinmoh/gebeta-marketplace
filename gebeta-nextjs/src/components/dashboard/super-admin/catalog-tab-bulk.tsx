import { useMemo, useState } from "react";
import { Download, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  CATALOG_CATEGORIES,
  CATALOG_IMPORT_TEMPLATE,
  validateImportCsv,
} from "@/services/dashboard/catalog-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import { useDashboardMutation } from "../hooks";
import { csvCell } from "./hooks";
import { InlineNotice, LoadingButton, SectionPanel, Status } from "./ui";

export function CatalogBulkTab({
  data,
  selectedIds,
  onExportFiltered,
}: {
  data: DashboardData;
  selectedIds: string[];
  onExportFiltered: () => void;
}) {
  const mutation = useDashboardMutation();
  const [scopeBiz, setScopeBiz] = useState("all");
  const [op, setOp] = useState<"availability" | "publish" | "category" | "price_pct" | "price_fixed" | "feature" | "archive">("availability");
  const [avail, setAvail] = useState("unavailable");
  const [pub, setPub] = useState("published");
  const [cat, setCat] = useState<string>("Ethiopian");
  const [numVal, setNumVal] = useState("5");
  const [csvText, setCsvText] = useState(CATALOG_IMPORT_TEMPLATE);
  const [resultMsg, setResultMsg] = useState("");

  const targetIds = useMemo(() => {
    if (scopeBiz !== "all") return data.products.filter((p) => p.vendorId === scopeBiz).map((p) => p.id);
    if (selectedIds.length) return selectedIds;
    return [];
  }, [data.products, scopeBiz, selectedIds]);

  const affectedBusinesses = useMemo(
    () => new Set(data.products.filter((p) => targetIds.includes(p.id)).map((p) => p.vendorId)).size,
    [data.products, targetIds],
  );

  const previewRows = useMemo(() => validateImportCsv(csvText, data.vendors), [csvText, data.vendors]);
  const validRows = previewRows.filter((r) => !r.error);
  const invalidRows = previewRows.filter((r) => r.error);

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([CATALOG_IMPORT_TEMPLATE], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "gebeta-catalog-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadErrors() {
    const rows = [["Line", "Name", "Business ID", "Error"], ...invalidRows.map((r) => [r.line, r.name, r.businessId, r.error ?? ""])];
    const url = URL.createObjectURL(new Blob([rows.map((r) => r.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "gebeta-import-errors.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function applyBatch() {
    if (!targetIds.length) {
      toast.error("Choose a business scope or select rows in All Products first.");
      return;
    }
    const res = await mutation.mutateAsync({
      resource: "products",
      action: "update",
      value: "bulk_update",
      payload: {
        ids: targetIds.join(","),
        op,
        availabilityState: avail,
        publicationStatus: pub,
        category: cat,
        value: Number(numVal) || 0,
        featured: true,
      },
    });
    setResultMsg(res.message);
  }

  async function runImport() {
    if (!validRows.length) return;
    const res = await mutation.mutateAsync({
      resource: "products",
      action: "create",
      value: "bulk_import",
      payload: { rows: JSON.stringify(validRows) },
    });
    setResultMsg(res.message);
  }

  return (
    <div className="gd-sa-page-stack">
      {resultMsg && <InlineNotice tone="success">{resultMsg}</InlineNotice>}

      <SectionPanel
        title="Batch catalog update"
        description="Preview affected products and businesses before applying changes. Mass deletion is intentionally replaced by safe archiving."
        action={
          <button type="button" className="gd-secondary" onClick={onExportFiltered}>
            <Download size={14} aria-hidden="true" /> Export filtered CSV
          </button>
        }
      >
        <div className="gd-sa-form-grid">
          <label>Target scope
            <select value={scopeBiz} onChange={(e) => setScopeBiz(e.target.value)}>
              <option value="all">Selected rows ({selectedIds.length})</option>
              {data.vendors.map((v) => <option key={v.id} value={v.id}>All products in {v.name}</option>)}
            </select>
          </label>
          <label>Bulk action
            <select
              value={op}
              onChange={(e) => {
                const v = e.target.value;
                if (v === "availability" || v === "publish" || v === "category" || v === "price_pct" || v === "price_fixed" || v === "feature" || v === "archive") setOp(v);
              }}
            >
              <option value="availability">Change availability</option>
              <option value="publish">Publish / unpublish</option>
              <option value="category">Change category</option>
              <option value="price_pct">Adjust price by %</option>
              <option value="price_fixed">Adjust price by fixed ETB</option>
              <option value="feature">Feature products</option>
              <option value="archive">Archive products (safe)</option>
            </select>
          </label>
          {op === "availability" && (
            <label>Availability
              <select value={avail} onChange={(e) => setAvail(e.target.value)}>
                <option value="available">Available</option>
                <option value="unavailable">Unavailable</option>
                <option value="temporarily_unavailable">Temp. unavailable</option>
                <option value="out_of_stock">Out of stock</option>
              </select>
            </label>
          )}
          {op === "publish" && (
            <label>Publication status
              <select value={pub} onChange={(e) => setPub(e.target.value)}>
                <option value="published">Published</option>
                <option value="hidden">Hidden</option>
                <option value="draft">Draft</option>
              </select>
            </label>
          )}
          {op === "category" && (
            <label>Category
              <select value={cat} onChange={(e) => setCat(e.target.value)}>
                {CATALOG_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
          )}
          {(op === "price_pct" || op === "price_fixed") && (
            <label>{op === "price_pct" ? "Percentage (+/-)" : "Fixed ETB (+/-)"}
              <input type="number" value={numVal} onChange={(e) => setNumVal(e.target.value)} />
            </label>
          )}
        </div>
        <div className="gd-sa-badge-row gd-sa-spacer-sm">
          <InlineNotice tone="info">
            Preview: <strong>{targetIds.length} product(s)</strong> across <strong>{affectedBusinesses} business(es)</strong> will be updated.
          </InlineNotice>
          <LoadingButton className="gd-primary" pending={mutation.isPending} disabled={!targetIds.length} onClick={() => void applyBatch()}>
            Apply batch update
          </LoadingButton>
        </div>
      </SectionPanel>

      <SectionPanel
        title="CSV import wizard (demo)"
        description="Download template, paste CSV rows, validate, inspect errors, and import valid items as Drafts."
        action={
          <button type="button" className="gd-secondary" onClick={downloadTemplate}>
            <Download size={14} aria-hidden="true" /> Template CSV
          </button>
        }
      >
        <div className="gd-sa-form-stack">
          <textarea rows={5} value={csvText} onChange={(e) => setCsvText(e.target.value)} aria-label="CSV import data" />
          <div className="gd-sa-badge-row">
            <Status value="active" />
            <small>{validRows.length} valid row(s)</small>
            {invalidRows.length > 0 && (
              <>
                <Status value="urgent" />
                <small>{invalidRows.length} invalid row(s)</small>
                <button type="button" className="gd-text-btn" onClick={downloadErrors}>Download error report</button>
              </>
            )}
            <LoadingButton className="gd-primary" pending={mutation.isPending} disabled={!validRows.length} onClick={() => void runImport()}>
              <Upload size={14} aria-hidden="true" /> Import {validRows.length} valid row(s)
            </LoadingButton>
          </div>
          {invalidRows.length > 0 && (
            <div className="gd-sa-event-list">
              {invalidRows.map((r) => (
                <div className="gd-sa-event-item" key={r.line}>
                  <strong>Line {r.line}: {r.name || "(blank)"}</strong>
                  <p className="gd-sa-text-danger">{r.error}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </SectionPanel>
    </div>
  );
}
