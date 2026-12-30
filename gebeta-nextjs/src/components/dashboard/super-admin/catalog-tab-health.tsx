"use client";
import { useMemo, useState } from "react";
import { Link } from "@/lib/navigation";
import { AlertTriangle, Download } from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import {
  computeProductAnalytics,
  detectCatalogHealthIssues,
  getEffectiveMenus,
} from "@/services/dashboard/catalog-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import { useDashboardMutation } from "../hooks";
import { csvCell } from "./hooks";
import { EmptyState, InlineNotice, SectionPanel, Status } from "./ui";

export function CatalogHealthTab({ data }: { data: DashboardData }) {
  const mutation = useDashboardMutation();
  const [scope, setScope] = useState<"all" | "product" | "menu" | "inventory">("all");
  const menus = useMemo(
    () => getEffectiveMenus(data.superAdmin?.menus, data.vendors, data.products),
    [data.superAdmin?.menus, data.vendors, data.products],
  );
  const allIssues = useMemo(
    () =>
      detectCatalogHealthIssues(
        data.products,
        data.vendors,
        menus,
        data.superAdmin?.dismissedHealthIssues ?? [],
      ),
    [data.products, data.vendors, menus, data.superAdmin?.dismissedHealthIssues],
  );
  const activeIssues = allIssues.filter((i) => !i.dismissed && (scope === "all" || i.scope === scope));
  const analytics = useMemo(
    () => computeProductAnalytics(data.products, data.vendors, data.orders),
    [data.products, data.vendors, data.orders],
  );

  function exportIssues() {
    const rows = [
      ["Severity", "Scope", "Issue", "Detail", "Target ID"],
      ...activeIssues.map((i) => [i.severity, i.scope, i.title, i.detail, i.targetId]),
    ];
    const url = URL.createObjectURL(new Blob([rows.map((r) => r.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "gebeta-catalog-health.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="gd-sa-page-stack">
      <InlineNotice tone="info">
        Health warnings never automatically hide or delete products. Sales analytics below are calculated strictly from delivered order items—never product price alone.
      </InlineNotice>

      <SectionPanel
        title={`Detected catalog issues (${activeIssues.length})`}
        action={
          <div className="gd-sa-badge-row">
            <select
              aria-label="Filter issue scope"
              value={scope}
              onChange={(e) => {
                const v = e.target.value;
                if (v === "all" || v === "product" || v === "menu" || v === "inventory") setScope(v);
              }}
            >
              <option value="all">All scopes</option>
              <option value="product">Products</option>
              <option value="menu">Menus</option>
            </select>
            <button type="button" className="gd-secondary" onClick={exportIssues}>
              <Download size={14} aria-hidden="true" /> Export report
            </button>
          </div>
        }
      >
        {activeIssues.length ? (
          <div className="gd-sa-alert-list">
            {activeIssues.slice(0, 30).map((issue) => (
              <div className={`gd-sa-alert-row sev-${issue.severity}`} key={issue.id}>
                <AlertTriangle size={16} aria-hidden="true" />
                <div>
                  <strong>{issue.title}</strong>
                  <small>{issue.scope} · {issue.detail}</small>
                </div>
                <Status value={issue.severity === "critical" ? "urgent" : issue.severity === "high" ? "high" : issue.severity === "medium" ? "pending" : "normal"} />
                <div className="gd-sa-badge-row">
                  {issue.scope !== "menu" && (
                    <Link className="gd-secondary" to="/dashboard/products/$id" params={{ id: issue.targetId }}>Edit</Link>
                  )}
                  <button
                    type="button"
                    className="gd-text-btn"
                    disabled={mutation.isPending}
                    onClick={() => void mutation.mutateAsync({ resource: "products", action: "update", id: issue.id, value: "health_dismiss" })}
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState compact title="Catalog looks healthy" text="No active product, menu, or inventory warnings." />
        )}
      </SectionPanel>

      {/* Catalog Performance Analytics (from real delivered order items) */}
      <div className="gd-sa-grid-2">
        <SectionPanel title="Most ordered products (delivered items)">
          {analytics.topOrdered.map((row, idx) => (
            <Link className="gd-sa-rank-row" to="/dashboard/products/$id" params={{ id: row.product.id }} key={row.product.id}>
              <span className="gd-sa-rank-number">{idx + 1}</span>
              <div><strong>{row.product.name}</strong><small>{row.vendorName}</small></div>
              <b>{row.qty} units · {formatPrice(row.gov)}</b>
            </Link>
          ))}
        </SectionPanel>
        <SectionPanel title="Business catalog comparison (order GOV)">
          {analytics.byBusiness.map((biz, idx) => (
            <Link className="gd-sa-rank-row" to="/dashboard/businesses/$id" params={{ id: biz.id }} key={biz.id}>
              <span className="gd-sa-rank-number">{idx + 1}</span>
              <div><strong>{biz.name}</strong><small>{biz.products} product(s)</small></div>
              <b>{formatPrice(biz.orderGov)}</b>
            </Link>
          ))}
        </SectionPanel>
      </div>
    </div>
  );
}
