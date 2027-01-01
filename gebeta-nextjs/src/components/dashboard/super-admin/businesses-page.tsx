"use client";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "@/lib/navigation";
import {
  ArrowRight,
  Check,
  Download,
  Filter,
  MapPin,
  Plus,
  RefreshCw,
  ShieldCheck,
  Star,
  Store,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { BusinessAccountStatus, Vendor } from "@/lib/catalog";
import { formatPrice } from "@/lib/catalog";
import type { SellerApplication } from "@/services/types";
import {
  computeBusinessFinancials,
  computeDirectoryCounts,
  defaultBusinessFilters,
  filterBusinesses,
  getAccountStatus,
  getBusinessCommissionRate,
  getBusinessOwnerSummary,
  getEffectiveBranches,
  getOperationalStatus,
  getVerificationStatus,
  type BusinessDirectoryFilters,
} from "@/services/dashboard/business-rules";
import { useDashboardMutation, useDashboardRefresh } from "../hooks";
import { BusinessQuickDrawer } from "./business-drawer";
import {
  AddBusinessWizard,
  ChangeBusinessStatusDialog,
  EditBusinessDialog,
  ManageOwnerDialog,
} from "./business-dialogs";
import { CustomerStorefrontPreviewDialog } from "./business-product-dialogs";
import { VerificationDecisionDialog } from "./business-verify-dialogs";
import { BusinessApplicationsSection, BusinessFilterPanel } from "./business-directory-parts";
import { ActionMenu, ModalDialog } from "./controls";
import { DataTable } from "./data-table";
import { csvCell } from "./hooks";
import { type SuperAdminPageProps } from "./page-utils";
import {
  LoadingButton,
  MetricCard,
  PageHeader,
  Status,
} from "./ui";

export function SuperAdminBusinessesPage({ data, section }: SuperAdminPageProps) {
  const navigate = useNavigate();
  const mutation = useDashboardMutation();
  const refresh = useDashboardRefresh();
  const isApplications = section === "applications";
  const defaultRate = data.platformSettings?.commission ?? 10;

  const [view, setView] = useState<"table" | "grid">("table");
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<BusinessDirectoryFilters>(() => defaultBusinessFilters());
  const [appQuery, setAppQuery] = useState("");
  const [appStatus, setAppStatus] = useState("all");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [editTarget, setEditTarget] = useState<Vendor | null>(null);
  const [ownerTarget, setOwnerTarget] = useState<Vendor | null>(null);
  const [statusTarget, setStatusTarget] = useState<{ vendor: Vendor; initial?: BusinessAccountStatus } | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<Vendor | null>(null);
  const [previewTarget, setPreviewTarget] = useState<Vendor | null>(null);
  const [bulkSuspendRows, setBulkSuspendRows] = useState<Vendor[] | null>(null);
  const [bulkReason, setBulkReason] = useState("");
  const [application, setApplication] = useState<SellerApplication | null>(null);
  const [appNote, setAppNote] = useState("");
  const [appDecisionError, setAppDecisionError] = useState("");

  const counts = useMemo(() => computeDirectoryCounts(data.vendors), [data.vendors]);
  const categories = useMemo(
    () => [...new Set(data.vendors.map((v) => v.category))].toSorted(),
    [data.vendors],
  );
  const locations = useMemo(
    () => [...new Set(data.vendors.map((v) => v.location.split(",")[0]?.trim() || v.location))].toSorted(),
    [data.vendors],
  );
  const zoneNames = useMemo(() => data.zones.map((z) => z.name), [data.zones]);

  const filteredVendors = useMemo(
    () => filterBusinesses(data.vendors, data.accounts, data.orders, filters),
    [data.vendors, data.accounts, data.orders, filters],
  );

  const selectedVendor = useMemo(
    () => (selectedId ? data.vendors.find((v) => v.id === selectedId) ?? null : null),
    [data.vendors, selectedId],
  );

  const applications = useMemo(() => {
    const q = appQuery.trim().toLowerCase();
    return data.sellerApplications.filter((item) => {
      if (appStatus !== "all" && (item.status ?? "pending") !== appStatus) return false;
      if (!q) return true;
      return [item.business, item.contact, item.phone, item.location, item.type]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [data.sellerApplications, appQuery, appStatus]);

  function exportBusinesses(rows: Vendor[]) {
    const header = [
      "ID",
      "Business",
      "Owner",
      "Phone",
      "Category",
      "Location",
      "Verification",
      "Operational",
      "Account Status",
      "Orders",
      "GOV (ETB)",
      "Commission %",
      "Commission (ETB)",
    ];
    const body = rows.map((v) => {
      const owner = getBusinessOwnerSummary(v, data.accounts);
      const fin = computeBusinessFinancials(v, data.orders, data.payments, data.refunds, data.settlements, defaultRate);
      const orderCount = data.orders.filter((o) => o.shop_id === v.id).length;
      return [
        v.id,
        v.name,
        owner.name,
        owner.phone,
        v.category,
        v.location,
        getVerificationStatus(v),
        getOperationalStatus(v),
        getAccountStatus(v),
        orderCount,
        fin.grossOrderValue,
        fin.commissionRate,
        fin.commissionGenerated,
      ];
    });
    const url = URL.createObjectURL(
      new Blob([[header, ...body].map((r) => r.map(csvCell).join(",")).join("\n")], {
        type: "text/csv;charset=utf-8",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "gebeta-businesses.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} business(es) (demo CSV)`);
  }

  async function toggleOperational(vendor: Vendor) {
    try {
      await mutation.mutateAsync({
        resource: "businesses",
        action: "update",
        id: vendor.id,
        value: "open",
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not change availability.");
    }
  }

  async function handleApplicationDecision(decision: "approve" | "reject" | "changes") {
    if (!application) return;
    setAppDecisionError("");
    if ((decision === "reject" || decision === "changes") && !appNote.trim()) {
      setAppDecisionError("Provide a reason or requested changes first.");
      return;
    }
    try {
      await mutation.mutateAsync({
        resource: "businesses",
        action: "review",
        id: application.id,
        value: decision,
        message: appNote.trim(),
      });
      setApplication(null);
      setAppNote("");
    } catch (err) {
      setAppDecisionError(err instanceof Error ? err.message : "Could not save decision.");
    }
  }

  async function confirmBulkSuspend() {
    if (!bulkSuspendRows || !bulkReason.trim()) return;
    const eligible = bulkSuspendRows.filter((v) => getAccountStatus(v) !== "suspended");
    for (const v of eligible) {
      await mutation.mutateAsync({
        resource: "businesses",
        action: "update",
        id: v.id,
        value: "status",
        message: bulkReason.trim(),
        payload: { status: "suspended", reason: bulkReason.trim() },
      });
    }
    toast.success(`Suspended ${eligible.length} business(es) (skipped ${bulkSuspendRows.length - eligible.length} already suspended)`);
    setBulkSuspendRows(null);
    setBulkReason("");
  }

  const pendingAppsCount = data.sellerApplications.filter((a) => (a.status ?? "pending") === "pending").length;
  const activeFilterCount = [
    filters.category !== "all",
    filters.verification !== "all",
    filters.operational !== "all",
    filters.location !== "all",
    Boolean(filters.dateFrom),
    Boolean(filters.dateTo),
    filters.performance !== "all",
    filters.accountStatus !== "all",
    filters.legalStatus !== "all",
    filters.branches !== "all",
  ].filter(Boolean).length;

  return (
    <div className="gd-sa-page-stack">
      <PageHeader
        eyebrow="MARKETPLACE"
        title={isApplications ? "Business applications" : "Businesses"}
        description={
          isApplications
            ? "Review partner onboarding applications and approve or request document updates."
            : "Manage marketplace businesses, owners, verification, and operations."
        }
        actions={
          <div className="gd-sa-ov-toolbar">
            <button type="button" className="gd-secondary" disabled={refresh.isPending} onClick={() => void refresh.mutateAsync()}>
              <RefreshCw size={15} aria-hidden="true" /> Refresh
            </button>
            {!isApplications && (
              <>
                <button type="button" className="gd-secondary" onClick={() => exportBusinesses(filteredVendors)}>
                  <Download size={15} aria-hidden="true" /> Export
                </button>
                <button type="button" className="gd-primary" onClick={() => setShowAdd(true)}>
                  <Plus size={15} aria-hidden="true" /> Add Business
                </button>
              </>
            )}
          </div>
        }
      />

      <div className="gd-sa-tabs">
        <Link to="/dashboard/businesses" className={!isApplications ? "active" : ""}>
          Directory <span>{data.vendors.length}</span>
        </Link>
        <Link to="/dashboard/businesses/applications" className={isApplications ? "active" : ""}>
          Applications <span>{pendingAppsCount}</span>
        </Link>
      </div>

      {isApplications ? (
        <BusinessApplicationsSection
          applications={applications}
          appQuery={appQuery}
          setAppQuery={setAppQuery}
          appStatus={appStatus}
          setAppStatus={setAppStatus}
          onSelect={(item) => {
            setApplication(item);
            setAppNote(item.note ?? "");
            setAppDecisionError("");
          }}
          application={application}
          appNote={appNote}
          setAppNote={setAppNote}
          appDecisionError={appDecisionError}
          pending={mutation.isPending}
          onCloseDrawer={() => setApplication(null)}
          onDecision={(decision) => void handleApplicationDecision(decision)}
        />
      ) : (
        <>
          {/* 4 Dynamic KPI Cards */}
          <div className="gd-sa-grid-4">
            <button type="button" className="gd-sa-kpi-link" onClick={() => setFilters((f) => ({ ...f, tab: "all" }))}>
              <MetricCard label="Total businesses" value={counts.all} icon={Store} tone="plum" detail={`${counts.totalActiveBranches} active branches`} />
            </button>
            <button type="button" className="gd-sa-kpi-link" onClick={() => setFilters((f) => ({ ...f, tab: "active" }))}>
              <MetricCard label="Active businesses" value={counts.active} icon={Check} tone="green" detail="Approved & operating" />
            </button>
            <button type="button" className="gd-sa-kpi-link" onClick={() => setFilters((f) => ({ ...f, tab: "pending" }))}>
              <MetricCard label="Pending verification" value={counts.pending} icon={ShieldCheck} tone="orange" detail="Awaiting review" />
            </button>
            <button type="button" className="gd-sa-kpi-link" onClick={() => setFilters((f) => ({ ...f, tab: "suspended" }))}>
              <MetricCard label="Suspended" value={counts.suspended} icon={XCircle} tone="blue" detail="Restricted businesses" />
            </button>
          </div>

          {/* 7 Status Tabs */}
          <div className="gd-sa-tabs gd-sa-tabs-wrap">
            {([
              ["all", "All Businesses", counts.all],
              ["active", "Active", counts.active],
              ["pending", "Pending Verification", counts.pending],
              ["incomplete", "Incomplete", counts.incomplete],
              ["rejected", "Rejected", counts.rejected],
              ["suspended", "Suspended", counts.suspended],
              ["closed", "Closed / Deactivated", counts.closed],
            ] as const).map(([key, label, count]) => (
              <button
                type="button"
                key={key}
                className={filters.tab === key ? "active" : ""}
                onClick={() => setFilters((f) => ({ ...f, tab: key }))}
              >
                {label} <span>{count}</span>
              </button>
            ))}
          </div>

          {/* Search + Advanced Filters + View Toggle */}
          <div className="gd-sa-biz-toolbar">
            <input
              aria-label="Search businesses"
              placeholder="Search name, ID, owner, email, phone, or reg. #..."
              value={filters.q}
              onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
            />
            <button
              type="button"
              className="gd-secondary"
              aria-expanded={showFilters}
              onClick={() => setShowFilters((s) => !s)}
            >
              <Filter size={14} aria-hidden="true" /> Filters{activeFilterCount ? ` (${activeFilterCount})` : ""}
            </button>
            {(activeFilterCount > 0 || filters.q || filters.tab !== "all") && (
              <button type="button" className="gd-text-btn" onClick={() => setFilters(defaultBusinessFilters())}>
                Clear filters
              </button>
            )}
            <div className="gd-sa-tabs">
              <button type="button" className={view === "table" ? "active" : ""} onClick={() => setView("table")}>Table</button>
              <button type="button" className={view === "grid" ? "active" : ""} onClick={() => setView("grid")}>Grid</button>
            </div>
          </div>

          {showFilters && (
            <BusinessFilterPanel
              filters={filters}
              setFilters={setFilters}
              categories={categories}
              locations={locations}
            />
          )}

          {view === "table" ? (
            <DataTable
              rows={filteredVendors}
              viewKey="businesses-v2"
              getId={(vendor) => vendor.id}
              onRowClick={(vendor) => void navigate({ to: "/dashboard/businesses/$id", params: { id: vendor.id } })}
              bulkActions={[
                { label: "Export selected", onRun: (rows) => exportBusinesses(rows) },
                {
                  label: "Suspend eligible",
                  destructive: true,
                  onRun: (rows) => setBulkSuspendRows(rows),
                },
              ]}
              columns={[
                {
                  id: "business",
                  label: "Business",
                  sortValue: (v) => v.name,
                  exportValue: (v) => v.name,
                  render: (v) => (
                    <div className="gd-sa-table-person">
                      <img className="gd-thumb" src={v.cover} alt="" />
                      <span>
                        <strong>{v.name}</strong>
                        <small>{v.id}</small>
                      </span>
                    </div>
                  ),
                },
                {
                  id: "owner",
                  label: "Owner",
                  sortValue: (v) => getBusinessOwnerSummary(v, data.accounts).name,
                  render: (v) => {
                    const o = getBusinessOwnerSummary(v, data.accounts);
                    return <><strong>{o.name}</strong><small>{o.phone}</small></>;
                  },
                },
                { id: "category", label: "Category", sortValue: (v) => v.category, render: (v) => v.category },
                {
                  id: "branches",
                  label: "Branches",
                  align: "right",
                  sortValue: (v) => getEffectiveBranches(v).length,
                  render: (v) => getEffectiveBranches(v).length,
                },
                {
                  id: "location",
                  label: "Location",
                  sortValue: (v) => v.location,
                  render: (v) => <><MapPin size={13} aria-hidden="true" /> {v.location}</>,
                },
                {
                  id: "verification",
                  label: "Verification",
                  sortValue: (v) => getVerificationStatus(v),
                  render: (v) => <Status domain="verification" value={getVerificationStatus(v)} />,
                },
                {
                  id: "operational",
                  label: "Operational",
                  sortValue: (v) => getOperationalStatus(v),
                  render: (v) => <Status domain="content" value={getOperationalStatus(v)} />,
                },
                {
                  id: "orders",
                  label: "Orders",
                  align: "right",
                  sortValue: (v) => data.orders.filter((o) => o.shop_id === v.id).length,
                  render: (v) => data.orders.filter((o) => o.shop_id === v.id).length,
                },
                {
                  id: "gov",
                  label: "GOV",
                  align: "right",
                  sortValue: (v) =>
                    computeBusinessFinancials(v, data.orders, data.payments, data.refunds, data.settlements, defaultRate).grossOrderValue,
                  render: (v) =>
                    formatPrice(
                      computeBusinessFinancials(v, data.orders, data.payments, data.refunds, data.settlements, defaultRate).grossOrderValue,
                    ),
                },
                {
                  id: "commission",
                  label: "Commission",
                  align: "right",
                  sortValue: (v) => getBusinessCommissionRate(v, defaultRate),
                  render: (v) => {
                    const fin = computeBusinessFinancials(v, data.orders, data.payments, data.refunds, data.settlements, defaultRate);
                    return <><strong>{fin.commissionRate}%</strong><small>{formatPrice(fin.commissionGenerated)}</small></>;
                  },
                },
                {
                  id: "status",
                  label: "Account",
                  sortValue: (v) => getAccountStatus(v),
                  render: (v) => <Status domain="account" value={getAccountStatus(v)} />,
                },
                {
                  id: "actions",
                  label: "Actions",
                  render: (v) => (
                    <div onClick={(e) => e.stopPropagation()}>
                      <ActionMenu
                        label={`Actions for ${v.name}`}
                        items={[
                          { id: "view", label: "View business", onSelect: () => void navigate({ to: "/dashboard/businesses/$id", params: { id: v.id } }) },
                          { id: "edit", label: "Edit business info", onSelect: () => setEditTarget(v) },
                          { id: "owner", label: "Manage owner", onSelect: () => setOwnerTarget(v) },
                          { id: "verify", label: "Review verification", onSelect: () => setVerifyTarget(v) },
                          { id: "products", label: "Manage products", onSelect: () => void navigate({ to: "/dashboard/businesses/$id", params: { id: v.id } }) },
                          { id: "toggle-op", label: getOperationalStatus(v) === "open" ? "Set closed" : "Set open", onSelect: () => void toggleOperational(v) },
                          { id: "preview", label: "Preview as customer", onSelect: () => setPreviewTarget(v) },
                          {
                            id: "suspend",
                            label: getAccountStatus(v) === "suspended" ? "Reactivate business" : "Suspend business",
                            destructive: getAccountStatus(v) !== "suspended",
                            onSelect: () => setStatusTarget({ vendor: v }),
                          },
                          {
                            id: "close",
                            label: "Deactivate / close",
                            destructive: true,
                            onSelect: () => setStatusTarget({ vendor: v, initial: "closed" }),
                          },
                        ]}
                      />
                    </div>
                  ),
                },
              ]}
            />
          ) : (
            <div className="gd-business-grid">
              {filteredVendors.map((vendor) => (
                <article className="gd-business-card" key={vendor.id}>
                  <Link to="/dashboard/businesses/$id" params={{ id: vendor.id }}>
                    <img src={vendor.cover} alt={vendor.name} />
                    <div>
                      <div className="gd-card-heading">
                        <h2>{vendor.name}</h2>
                        <Status domain="account" value={getAccountStatus(vendor)} />
                      </div>
                      <p>{vendor.category}</p>
                      <small>{vendor.location}</small>
                      <div className="gd-sa-badge-row">
                        <Status domain="verification" value={getVerificationStatus(vendor)} />
                        <Status domain="content" value={getOperationalStatus(vendor)} />
                      </div>
                      <div className="gd-card-meta">
                        <span><Star size={12} fill="currentColor" aria-hidden="true" /> {vendor.rating} · {data.orders.filter((o) => o.shop_id === vendor.id).length} orders</span>
                        <ArrowRight size={16} aria-hidden="true" />
                      </div>
                    </div>
                  </Link>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {selectedVendor && (
        <BusinessQuickDrawer
          key={selectedVendor.id}
          vendor={selectedVendor}
          data={data}
          onClose={() => setSelectedId(null)}
          onEdit={() => setEditTarget(selectedVendor)}
          onOwner={() => setOwnerTarget(selectedVendor)}
          onStatus={() => setStatusTarget({ vendor: selectedVendor })}
          onVerify={() => setVerifyTarget(selectedVendor)}
          onPreview={() => setPreviewTarget(selectedVendor)}
        />
      )}

      {showAdd && (
        <AddBusinessWizard
          defaultCommission={defaultRate}
          zones={zoneNames}
          onClose={() => setShowAdd(false)}
        />
      )}
      {editTarget && <EditBusinessDialog vendor={editTarget} zones={zoneNames} onClose={() => setEditTarget(null)} />}
      {ownerTarget && <ManageOwnerDialog vendor={ownerTarget} accounts={data.accounts} onClose={() => setOwnerTarget(null)} />}
      {verifyTarget && <VerificationDecisionDialog vendor={verifyTarget} onClose={() => setVerifyTarget(null)} />}
      {previewTarget && (
        <CustomerStorefrontPreviewDialog
          vendor={previewTarget}
          products={data.products.filter((p) => p.vendorId === previewTarget.id)}
          onClose={() => setPreviewTarget(null)}
        />
      )}
      {statusTarget && (
        <ChangeBusinessStatusDialog
          vendor={statusTarget.vendor}
          {...(statusTarget.initial ? { initialStatus: statusTarget.initial } : {})}
          onClose={() => setStatusTarget(null)}
        />
      )}

      {bulkSuspendRows && (
        <ModalDialog
          title={`Suspend ${bulkSuspendRows.length} selected business(es)?`}
          description="Only active/non-suspended businesses will be suspended. A reason is required and recorded."
          pending={mutation.isPending}
          onClose={() => setBulkSuspendRows(null)}
          footer={
            <>
              <button type="button" className="gd-secondary" onClick={() => setBulkSuspendRows(null)}>Cancel</button>
              <LoadingButton className="gd-sa-danger" pending={mutation.isPending} disabled={!bulkReason.trim()} onClick={() => void confirmBulkSuspend()}>
                Confirm suspension
              </LoadingButton>
            </>
          }
        >
          <div className="gd-sa-form-stack">
            <label>Suspension reason *<textarea value={bulkReason} onChange={(e) => setBulkReason(e.target.value)} /></label>
          </div>
        </ModalDialog>
      )}
    </div>
  );
}
