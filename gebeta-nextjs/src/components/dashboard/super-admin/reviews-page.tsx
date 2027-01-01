import { useMemo, useState } from "react";
import { Download, Filter, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { orderNumberForId } from "@/lib/order-status";
import {
  defaultReviewFilters,
  enrichReviewsWithDemoTargets,
  filterReviews,
  inferReviewTargetType,
  isReviewVerifiedPurchase,
  type ReviewFilters,
} from "@/services/dashboard/review-rules";
import type { Review, ReviewStatus } from "@/services/dashboard/types";
import { useDashboardMutation, useDashboardRefresh } from "../hooks";
import { ActionMenu, ModalDialog } from "./controls";
import { DataTable } from "./data-table";
import { csvCell } from "./hooks";
import { type SuperAdminPageProps } from "./page-utils";
import { ReviewDetailDrawer } from "./reviews-drawer";
import { ReviewsOverviewTab } from "./reviews-overview-tab";
import { InlineNotice, LoadingButton, PageHeader, RelativeTime, Status } from "./ui";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "product", label: "Product Reviews" },
  { id: "business", label: "Business & Branch" },
  { id: "delivery", label: "Delivery & Rider" },
  { id: "platform", label: "Platform Reviews" },
  { id: "moderation", label: "Moderation & Reports" },
] as const;

export function SuperAdminReviewsPage({ data }: SuperAdminPageProps) {
  const mutation = useDashboardMutation();
  const refresh = useDashboardRefresh();
  const [filters, setFilters] = useState<ReviewFilters>(() => defaultReviewFilters());
  const [showFilters, setShowFilters] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [bulkHideRows, setBulkHideRows] = useState<Review[] | null>(null);
  const [bulkReason, setBulkReason] = useState("");

  const reviews = useMemo(
    () => enrichReviewsWithDemoTargets(data.superAdmin?.reviews ?? [], data.products, data.riders),
    [data.superAdmin?.reviews, data.products, data.riders],
  );

  const filtered = useMemo(
    () => filterReviews(reviews, data.orders, data.vendors, data.products, data.riders, data.accounts, filters),
    [reviews, data.orders, data.vendors, data.products, data.riders, data.accounts, filters],
  );

  const selected = selectedId ? reviews.find((r) => r.id === selectedId) ?? null : null;

  function exportCsv(rows: Review[]) {
    const header = ["ID", "Type", "Rating", "Status", "Verified", "Order", "Customer", "Business", "Comment", "Date"];
    const body = rows.map((r) => [
      r.id,
      inferReviewTargetType(r),
      r.rating,
      r.status,
      isReviewVerifiedPurchase(r, data.orders) ? "Yes" : "No",
      r.orderId,
      data.accounts.find((a) => a.id === r.customerId)?.name ?? r.customerId,
      data.vendors.find((v) => v.id === r.businessId)?.name ?? r.businessId,
      r.comment,
      r.date,
    ]);
    const url = URL.createObjectURL(
      new Blob([[header, ...body].map((r) => r.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "gebeta-reviews.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} review(s) (demo CSV)`);
  }

  async function confirmBulkHide() {
    if (!bulkHideRows || !bulkReason.trim()) return;
    for (const r of bulkHideRows) {
      await mutation.mutateAsync({
        resource: "reviews",
        action: "update",
        id: r.id,
        value: "hide",
        message: bulkReason.trim(),
      });
    }
    setBulkHideRows(null);
    setBulkReason("");
  }

  return (
    <div className="gd-sa-page-stack">
      <PageHeader
        eyebrow="MARKETPLACE FEEDBACK"
        title="Reviews & Ratings"
        description="Manage product, business & branch, delivery & rider, and Gebeta platform reviews separately."
        actions={
          <div className="gd-sa-ov-toolbar">
            <button type="button" className="gd-secondary" disabled={refresh.isPending} onClick={() => void refresh.mutateAsync()}>
              <RefreshCw size={15} aria-hidden="true" /> Refresh
            </button>
            <button type="button" className="gd-primary" onClick={() => exportCsv(filtered)}>
              <Download size={15} aria-hidden="true" /> Export
            </button>
          </div>
        }
      />

      <nav className="gd-sa-tabs gd-sa-tabs-wrap" aria-label="Review sections">
        {TABS.map((t) => (
          <button
            type="button"
            key={t.id}
            className={filters.tab === t.id ? "active" : ""}
            onClick={() => setFilters((f) => ({ ...f, tab: t.id }))}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {filters.tab === "overview" ? (
        <ReviewsOverviewTab
          reviews={reviews}
          data={data}
          onSelectTab={(tab) => setFilters((f) => ({ ...f, tab }))}
        />
      ) : (
        <>
          {filters.tab === "delivery" && (
            <InlineNotice tone="info">
              Delivery reviews inform workforce coaching and investigations—low ratings never automatically suspend or penalize a rider.
            </InlineNotice>
          )}
          {filters.tab === "platform" && (
            <InlineNotice tone="info">
              Platform reviews measure Gebeta app usability, payments, ordering, and support independently from product or business ratings.
            </InlineNotice>
          )}

          <div className="gd-sa-biz-toolbar">
            <input
              aria-label="Search reviews"
              placeholder="Search review ID, order, comment, customer, business, product, rider..."
              value={filters.q}
              onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
            />
            <button type="button" className="gd-secondary" aria-expanded={showFilters} onClick={() => setShowFilters((s) => !s)}>
              <Filter size={14} aria-hidden="true" /> Filters
            </button>
            <button type="button" className="gd-text-btn" onClick={() => setFilters((f) => ({ ...defaultReviewFilters(), tab: f.tab }))}>
              Clear filters
            </button>
          </div>

          {showFilters && (
            <div className="gd-sa-biz-filters">
              <label>Rating
                <select
                  value={filters.rating}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === "all" || v === "1" || v === "2" || v === "3" || v === "4" || v === "5") setFilters((f) => ({ ...f, rating: v }));
                  }}
                >
                  <option value="all">All stars</option>
                  <option value="5">5 stars</option><option value="4">4 stars</option>
                  <option value="3">3 stars</option><option value="2">2 stars</option><option value="1">1 star</option>
                </select>
              </label>
              <label>Status
                <select
                  value={filters.status}
                  onChange={(e) => {
                    const v = e.target.value;
                    const valid: Array<"all" | ReviewStatus> = ["all", "published", "pending", "hidden", "flagged", "reported", "rejected", "removed"];
                    const found = valid.find((item) => item === v);
                    if (found) setFilters((f) => ({ ...f, status: found }));
                  }}
                >
                  <option value="all">All statuses</option>
                  <option value="published">Published</option><option value="pending">Pending</option>
                  <option value="reported">Reported</option><option value="flagged">Flagged</option>
                  <option value="hidden">Hidden</option><option value="rejected">Rejected</option><option value="removed">Removed</option>
                </select>
              </label>
              <label>Business
                <select value={filters.businessId} onChange={(e) => setFilters((f) => ({ ...f, businessId: e.target.value }))}>
                  <option value="all">All businesses</option>
                  {data.vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
              </label>
              <label>Verified purchase
                <select value={filters.verified} onChange={(e) => setFilters((f) => ({ ...f, verified: e.target.value === "yes" ? "yes" : e.target.value === "no" ? "no" : "all" }))}>
                  <option value="all">All</option><option value="yes">Verified only</option><option value="no">Unverified</option>
                </select>
              </label>
              <label>Date from<input type="date" value={filters.dateFrom} onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))} /></label>
              <label>Date to<input type="date" value={filters.dateTo} onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value }))} /></label>
              <label className="gd-sa-check-row">
                <input type="checkbox" checked={filters.reportedOnly} onChange={(e) => setFilters((f) => ({ ...f, reportedOnly: e.target.checked }))} />
                <span>Reported / flagged only</span>
              </label>
            </div>
          )}

          <DataTable
            rows={filtered}
            viewKey={`reviews-${filters.tab}`}
            getId={(r) => r.id}
            onRowClick={(r) => setSelectedId(r.id)}
            bulkActions={[
              { label: "Export selected", onRun: (rows) => exportCsv(rows) },
              { label: "Hide selected (reason required)", destructive: true, onRun: (rows) => setBulkHideRows(rows) },
            ]}
            columns={[
              { id: "target", label: "Target", render: (r) => <strong>{inferReviewTargetType(r)}</strong> },
              {
                id: "subject",
                label: "Subject",
                render: (r) => {
                  const prod = r.productId ? data.products.find((p) => p.id === r.productId)?.name : undefined;
                  const rd = r.riderId ? data.riders.find((item) => item.id === r.riderId)?.name : undefined;
                  const biz = data.vendors.find((v) => v.id === r.businessId)?.name ?? "Gebeta";
                  return <><strong>{prod ?? rd ?? biz}</strong><small>{r.orderId ? orderNumberForId(r.orderId, data.orders) : "Independent"}</small></>;
                },
              },
              {
                id: "customer",
                label: "Customer",
                render: (r) => (
                  <>
                    <strong>{data.accounts.find((a) => a.id === r.customerId)?.name ?? r.customerId}</strong>
                    <small>{isReviewVerifiedPurchase(r, data.orders) ? "Verified" : "Unverified"}</small>
                  </>
                ),
              },
              { id: "rating", label: "Rating", sortValue: (r) => r.rating, render: (r) => <strong>★ {r.rating}</strong> },
              { id: "comment", label: "Review", render: (r) => <span>{r.comment.slice(0, 72)}{r.comment.length > 72 ? "…" : ""}</span> },
              { id: "date", label: "Date", sortValue: (r) => r.date, render: (r) => <RelativeTime date={r.date} /> },
              { id: "status", label: "Status", sortValue: (r) => r.status, render: (r) => <Status domain="content" value={r.status} /> },
              {
                id: "actions",
                label: "Actions",
                render: (r) => (
                  <div onClick={(e) => e.stopPropagation()}>
                    <ActionMenu
                      label={`Actions for review ${r.id}`}
                      items={[
                        { id: "view", label: "View & moderate", onSelect: () => setSelectedId(r.id) },
                        { id: "restore", label: "Publish / restore", onSelect: () => void mutation.mutateAsync({ resource: "reviews", action: "update", id: r.id, value: "restore" }) },
                        { id: "hide", label: "Hide (with reason)", destructive: true, onSelect: () => setBulkHideRows([r]) },
                      ]}
                    />
                  </div>
                ),
              },
            ]}
          />
        </>
      )}

      {selected && <ReviewDetailDrawer key={selected.id} review={selected} data={data} onClose={() => setSelectedId(null)} />}

      {bulkHideRows && (
        <ModalDialog
          title={`Hide ${bulkHideRows.length} review(s)?`}
          description="Original ratings and text remain preserved for audit. A moderation reason is required."
          pending={mutation.isPending}
          onClose={() => setBulkHideRows(null)}
          footer={
            <>
              <button type="button" className="gd-secondary" onClick={() => setBulkHideRows(null)}>Cancel</button>
              <LoadingButton className="gd-sa-danger" pending={mutation.isPending} disabled={!bulkReason.trim()} onClick={() => void confirmBulkHide()}>
                Confirm hide
              </LoadingButton>
            </>
          }
        >
          <div className="gd-sa-form-stack">
            <label>Moderation reason *<textarea value={bulkReason} onChange={(e) => setBulkReason(e.target.value)} /></label>
          </div>
        </ModalDialog>
      )}
    </div>
  );
}
