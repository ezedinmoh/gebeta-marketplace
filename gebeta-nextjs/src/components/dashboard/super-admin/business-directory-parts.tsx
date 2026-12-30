import { Check } from "lucide-react";
import type { SellerApplication } from "@/services/types";
import type { BusinessDirectoryFilters } from "@/services/dashboard/business-rules";
import { DataTable } from "./data-table";
import { DetailList, dateLabel } from "./page-utils";
import { DetailDrawer, InlineNotice, RelativeTime, SectionPanel, Status } from "./ui";

export function BusinessFilterPanel({
  filters,
  setFilters,
  categories,
  locations,
}: {
  filters: BusinessDirectoryFilters;
  setFilters: React.Dispatch<React.SetStateAction<BusinessDirectoryFilters>>;
  categories: string[];
  locations: string[];
}) {
  return (
    <div className="gd-sa-biz-filters">
      <label>Category
        <select value={filters.category} onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}>
          <option value="all">All categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </label>
      <label>Verification
        <select
          value={filters.verification}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "all" || v === "pending" || v === "approved" || v === "rejected" || v === "expired") {
              setFilters((f) => ({ ...f, verification: v }));
            }
          }}
        >
          <option value="all">All</option>
          <option value="approved">Verified</option>
          <option value="pending">Pending</option>
          <option value="rejected">Rejected</option>
          <option value="expired">Expired</option>
        </select>
      </label>
      <label>Operational
        <select
          value={filters.operational}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "all" || v === "open" || v === "closed" || v === "unavailable") {
              setFilters((f) => ({ ...f, operational: v }));
            }
          }}
        >
          <option value="all">All</option>
          <option value="open">Open</option>
          <option value="closed">Closed</option>
          <option value="unavailable">Unavailable</option>
        </select>
      </label>
      <label>City / location
        <select value={filters.location} onChange={(e) => setFilters((f) => ({ ...f, location: e.target.value }))}>
          <option value="all">All locations</option>
          {locations.map((loc) => <option key={loc} value={loc}>{loc}</option>)}
        </select>
      </label>
      <label>Performance
        <select
          value={filters.performance}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "all" || v === "high" || v === "medium" || v === "low") {
              setFilters((f) => ({ ...f, performance: v }));
            }
          }}
        >
          <option value="all">All</option>
          <option value="high">High (4.7★, 5+ orders)</option>
          <option value="medium">Standard</option>
          <option value="low">Needs attention</option>
        </select>
      </label>
      <label>Legal docs
        <select
          value={filters.legalStatus}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "all" || v === "complete" || v === "pending" || v === "issues") {
              setFilters((f) => ({ ...f, legalStatus: v }));
            }
          }}
        >
          <option value="all">All</option>
          <option value="complete">Complete</option>
          <option value="pending">Pending review</option>
          <option value="issues">Rejected / Expired</option>
        </select>
      </label>
      <label>Branches
        <select
          value={filters.branches}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "all" || v === "single" || v === "multi") {
              setFilters((f) => ({ ...f, branches: v }));
            }
          }}
        >
          <option value="all">All businesses</option>
          <option value="single">Single branch (1)</option>
          <option value="multi">Multi-branch (2+)</option>
        </select>
      </label>
      <label>Registered from<input type="date" value={filters.dateFrom} onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))} /></label>
      <label>Registered to<input type="date" value={filters.dateTo} onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value }))} /></label>
    </div>
  );
}

export function BusinessApplicationsSection({
  applications,
  appQuery,
  setAppQuery,
  appStatus,
  setAppStatus,
  onSelect,
  application,
  appNote,
  setAppNote,
  appDecisionError,
  pending,
  onCloseDrawer,
  onDecision,
}: {
  applications: SellerApplication[];
  appQuery: string;
  setAppQuery: (v: string) => void;
  appStatus: string;
  setAppStatus: (v: string) => void;
  onSelect: (item: SellerApplication) => void;
  application: SellerApplication | null;
  appNote: string;
  setAppNote: (v: string) => void;
  appDecisionError: string;
  pending: boolean;
  onCloseDrawer: () => void;
  onDecision: (decision: "approve" | "reject" | "changes") => void;
}) {
  return (
    <>
      <div className="gd-sa-biz-toolbar">
        <input
          aria-label="Search applications"
          placeholder="Search business, contact, phone, location..."
          value={appQuery}
          onChange={(e) => setAppQuery(e.target.value)}
        />
        <select aria-label="Application status" value={appStatus} onChange={(e) => setAppStatus(e.target.value)}>
          <option value="all">All applications</option>
          <option value="pending">Pending</option>
          <option value="changes_requested">Changes requested</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>
      <DataTable
        rows={applications}
        viewKey="applications"
        getId={(item) => item.id}
        onRowClick={onSelect}
        columns={[
          { id: "business", label: "Business", sortValue: (item) => item.business, render: (item) => <><strong>{item.business}</strong><small>{item.type}</small></> },
          { id: "contact", label: "Contact", sortValue: (item) => item.contact, render: (item) => <><strong>{item.contact}</strong><small>{item.phone}</small></> },
          { id: "location", label: "Location", sortValue: (item) => item.location, render: (item) => item.location },
          { id: "date", label: "Submitted", sortValue: (item) => item.createdAt, render: (item) => <RelativeTime date={item.createdAt} /> },
          { id: "status", label: "Status", sortValue: (item) => item.status ?? "pending", render: (item) => <Status domain="verification" value={item.status ?? "pending"} /> },
        ]}
      />
      {application && (
        <DetailDrawer
          title={application.business}
          eyebrow="SELLER APPLICATION"
          onClose={onCloseDrawer}
          footer={
            <>
              <button type="button" className="gd-sa-danger" disabled={pending} onClick={() => onDecision("reject")}>Reject</button>
              <button type="button" className="gd-secondary" disabled={pending} onClick={() => onDecision("changes")}>Request changes</button>
              <button type="button" className="gd-primary" disabled={pending} onClick={() => onDecision("approve")}>
                <Check size={15} aria-hidden="true" /> Approve
              </button>
            </>
          }
        >
          <div className="gd-sa-page-stack">
            <Status domain="verification" value={application.status ?? "pending"} />
            {appDecisionError && <InlineNotice tone="danger">{appDecisionError}</InlineNotice>}
            <DetailList
              items={[
                ["Contact", application.contact],
                ["Phone", application.phone],
                ["Type", application.type],
                ["Location", application.location],
                ["Submitted", dateLabel(application.createdAt)],
                ["Reviewed by", application.reviewedBy ?? "Pending review"],
              ]}
            />
            <SectionPanel title="Review note / reason">
              <textarea
                value={appNote}
                onChange={(e) => setAppNote(e.target.value)}
                placeholder="Required for reject or request changes..."
              />
            </SectionPanel>
            <InlineNotice tone="info">
              Approving adds a local demo business record. No live seller account or email is created.
            </InlineNotice>
          </div>
        </DetailDrawer>
      )}
    </>
  );
}
