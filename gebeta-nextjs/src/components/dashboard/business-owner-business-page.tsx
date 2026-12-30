import { useState } from "react";
import { Building2, Clock3, FileCheck2, MapPin, Plus, ShieldCheck, Store } from "lucide-react";
import type { BusinessBranch, BusinessLegalDocType } from "@/lib/catalog";
import {
  LEGAL_DOC_CATEGORIES,
  getAccountStatus,
  getEffectiveBranches,
  getOperationalStatus,
  getVerificationStatus,
} from "@/services/dashboard/business-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import { BranchDetailsDrawer } from "./business-owner-branch-drawer";
import { useDashboardMutation } from "./hooks";
import { Badge, DemoBadge, Empty, Panel } from "./shared";

type BusinessTab = "overview" | "branches" | "locations" | "documents";

export function BusinessOwnerBusinessPage({
  data,
  initialVendorId,
}: {
  data: DashboardData;
  initialVendorId?: string;
}) {
  const mutation = useDashboardMutation();
  const vendor = (initialVendorId ? data.vendors.find((v) => v.id === initialVendorId) : data.vendors[0]) ?? data.vendors[0];
  const [tab, setTab] = useState<BusinessTab>("overview");
  const [activeBranchId, setActiveBranchId] = useState<string | null>(null);
  const [showAddBranch, setShowAddBranch] = useState(false);
  const [showChangeReq, setShowChangeReq] = useState(false);
  const [docModalType, setDocModalType] = useState<BusinessLegalDocType | null>(null);

  // Permitted business profile form state
  const [description, setDescription] = useState(vendor?.description ?? "");
  const [phone, setPhone] = useState(vendor?.phone ?? "");
  const [email, setEmail] = useState(vendor?.email ?? "");
  const [hours, setHours] = useState(vendor?.hours ?? "");
  const [holidayNote, setHolidayNote] = useState(vendor?.holidayNote ?? "");

  // Add branch form state (Direct + Approval Request)
  const [brName, setBrName] = useState("");
  const [brAddress, setBrAddress] = useState("");
  const [brZone, setBrZone] = useState(data.zones[0]?.name ?? "Bole");
  const [brPhone, setBrPhone] = useState("");
  const [brEmail, setBrEmail] = useState("");
  const [brHours, setBrHours] = useState("08:00–21:00");
  const [brManager, setBrManager] = useState("");
  const [brLat, setBrLat] = useState("");
  const [brLng, setBrLng] = useState("");
  const [brDocRef, setBrDocRef] = useState("");
  const [brMode, setBrMode] = useState<"direct" | "request">("request");

  // Restricted change request & document resubmission state
  const [chgField, setChgField] = useState("legal business name");
  const [chgValue, setChgValue] = useState("");
  const [chgReason, setChgReason] = useState("");
  const [docFile, setDocFile] = useState("");
  const [docExpiry, setDocExpiry] = useState("");
  const [docNote, setDocNote] = useState("");

  if (!vendor) {
    return <Empty text="No business is linked to your owner account yet." />;
  }

  const branches = getEffectiveBranches(vendor);
  const activeBranch: BusinessBranch | undefined = activeBranchId
    ? branches.find((b) => b.id === activeBranchId)
    : undefined;
  const bizOrders = data.orders.filter((o) => o.shop_id === vendor.id);
  const docs = vendor.legalDocuments ?? [];

  function saveProfile() {
    mutation.mutate({
      resource: "businesses",
      action: "update",
      id: vendor!.id,
      value: "owner_profile",
      payload: { description, phone, email, hours, holidayNote },
    });
  }

  function submitBranch() {
    mutation.mutate(
      {
        resource: "businesses",
        action: "update",
        id: vendor!.id,
        value: "owner_branch_create",
        payload: {
          name: brName,
          address: brAddress,
          zone: brZone,
          phone: brPhone,
          email: brEmail,
          hours: brHours,
          managerName: brManager,
          lat: brLat,
          lng: brLng,
          documentRef: brDocRef,
          creationMode: brMode,
        },
      },
      {
        onSuccess: () => {
          setShowAddBranch(false);
          setBrName("");
          setBrAddress("");
          setBrPhone("");
          setBrEmail("");
          setBrManager("");
          setBrLat("");
          setBrLng("");
          setBrDocRef("");
        },
      },
    );
  }

  function submitChangeRequest() {
    mutation.mutate(
      {
        resource: "businesses",
        action: "update",
        id: vendor!.id,
        value: "owner_change_request",
        payload: { field: chgField, requestedValue: chgValue, reason: chgReason },
      },
      {
        onSuccess: () => {
          setShowChangeReq(false);
          setChgValue("");
          setChgReason("");
        },
      },
    );
  }

  function submitDoc() {
    if (!docModalType) return;
    mutation.mutate(
      {
        resource: "businesses",
        action: "update",
        id: vendor!.id,
        value: "owner_doc_submit",
        payload: { docType: docModalType, fileName: docFile, expiresAt: docExpiry, note: docNote },
      },
      {
        onSuccess: () => {
          setDocModalType(null);
          setDocFile("");
          setDocExpiry("");
          setDocNote("");
        },
      },
    );
  }

  return (
    <div className="gd-bb-stack">
      <header className="gd-bb-header">
        <div className="gd-bb-brand">
          {vendor.cover && <img src={vendor.cover} alt={vendor.name} className="gd-bb-logo" />}
          <div>
            <span className="gd-eyebrow">BUSINESS MANAGEMENT · SINGLE OWNER</span>
            <h1>{vendor.name}</h1>
            <p>{vendor.category} · {branches.length} branch(es) · ★ {vendor.rating.toFixed(1)}</p>
          </div>
        </div>
        <div className="gd-bb-actions">
          <DemoBadge />
          <Badge status={getVerificationStatus(vendor)} />
          <Badge status={getAccountStatus(vendor)} />
          <button
            type="button"
            className="gd-secondary"
            onClick={() => mutation.mutate({ resource: "businesses", action: "update", id: vendor.id, value: "open" })}
          >
            {getOperationalStatus(vendor) === "open" ? "Close storefront" : "Open storefront"}
          </button>
          <button type="button" className="gd-primary" onClick={() => setShowAddBranch(true)}>
            <Plus size={15} aria-hidden="true" /> Add new branch
          </button>
        </div>
      </header>

      <div className="gd-bb-tabs" role="tablist" aria-label="Business management sections">
        <button type="button" role="tab" aria-selected={tab === "overview"} onClick={() => setTab("overview")}>
          <Building2 size={14} aria-hidden="true" /> Business Overview
        </button>
        <button type="button" role="tab" aria-selected={tab === "branches"} onClick={() => setTab("branches")}>
          <Store size={14} aria-hidden="true" /> Branches ({branches.length})
        </button>
        <button type="button" role="tab" aria-selected={tab === "locations"} onClick={() => setTab("locations")}>
          <MapPin size={14} aria-hidden="true" /> Locations & Hours
        </button>
        <button type="button" role="tab" aria-selected={tab === "documents"} onClick={() => setTab("documents")}>
          <FileCheck2 size={14} aria-hidden="true" /> Business Documents
        </button>
      </div>

      {tab === "overview" && (
        <div className="gd-bb-grid-2">
          <Panel title="Business identity & summary">
            <div className="gd-bb-meta-list">
              <div className="gd-bb-meta-row"><span>Legal business name</span><strong>{vendor.name}</strong></div>
              <div className="gd-bb-meta-row"><span>Category</span><strong>{vendor.category}</strong></div>
              <div className="gd-bb-meta-row"><span>Registration number</span><strong>{vendor.registrationNumber ?? "Pending record"}</strong></div>
              <div className="gd-bb-meta-row"><span>Verification status</span><Badge status={getVerificationStatus(vendor)} /></div>
              <div className="gd-bb-meta-row"><span>Operational status</span><Badge status={getOperationalStatus(vendor)} /></div>
              <div className="gd-bb-meta-row"><span>Total branches</span><strong>{branches.length}</strong></div>
              <div className="gd-bb-meta-row"><span>Overall rating</span><strong>{vendor.rating.toFixed(1)} ★ ({vendor.reviews} reviews)</strong></div>
            </div>
            <div style={{ marginTop: 12 }}>
              <button type="button" className="gd-secondary" onClick={() => setShowChangeReq(true)}>
                <ShieldCheck size={14} aria-hidden="true" /> Request restricted change
              </button>
            </div>
            <p className="gd-bb-note" style={{ marginTop: 8 }}>
              Legal name, category, and registration changes require Gebeta admin approval.
            </p>
          </Panel>

          <Panel title="Edit permitted profile details">
            <div className="gd-bb-form">
              <label className="gd-bb-field">Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} /></label>
              <div className="gd-bb-form-grid">
                <label className="gd-bb-field">Contact phone<input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+2519..." /></label>
                <label className="gd-bb-field">Contact email<input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="contact@business.com" /></label>
              </div>
              <label className="gd-bb-field">Default operating hours<input value={hours} onChange={(e) => setHours(e.target.value)} placeholder="08:00–22:00" /></label>
              <label className="gd-bb-field">Holiday / temporary note<input value={holidayNote} onChange={(e) => setHolidayNote(e.target.value)} placeholder="Optional notice for customers" /></label>
              <button type="button" className="gd-primary" onClick={saveProfile}>Save profile changes</button>
            </div>
          </Panel>
        </div>
      )}

      {tab === "branches" && (
        <div className="gd-bb-stack">
          <div className="gd-bb-branch-cards">
            {branches.map((branch, idx) => {
              const ordersCount = bizOrders.filter(
                (o) => o.branchId === branch.id || (!o.branchId && idx === 0),
              ).length;
              return (
                <article className="gd-bb-branch-card" key={branch.id}>
                  <div className="gd-bb-branch-top">
                    <div>
                      <h3>{branch.name}</h3>
                      <small>{branch.code ?? `BR-${idx + 1}`} · {branch.zone} · {branch.address}</small>
                    </div>
                    <Badge status={branch.operationalStatus} />
                  </div>
                  <div className="gd-bb-pills">
                    <Badge status={branch.accountStatus} />
                    <Badge status={branch.verificationStatus ?? "pending"} />
                    {branch.creationMode && <Badge status={branch.creationMode === "direct" ? "direct" : "request"} />}
                  </div>
                  <div className="gd-bb-meta-list">
                    <div className="gd-bb-meta-row"><span>Orders</span><strong>{ordersCount}</strong></div>
                    <div className="gd-bb-meta-row"><span>Rating</span><strong>{vendor.rating.toFixed(1)} ★</strong></div>
                    <div className="gd-bb-meta-row"><span>Hours</span><strong>{branch.hours}</strong></div>
                    <div className="gd-bb-meta-row"><span>Phone</span><strong>{branch.phone}</strong></div>
                  </div>
                  {branch.verificationStatus === "rejected" && branch.rejectionReason && (
                    <div className="gd-bb-reject">Rejected: {branch.rejectionReason}</div>
                  )}
                  <div className="gd-bb-card-actions">
                    <button type="button" className="gd-primary" onClick={() => setActiveBranchId(branch.id)}>
                      Open workspace
                    </button>
                    <button
                      type="button"
                      className="gd-secondary"
                      onClick={() =>
                        mutation.mutate({
                          resource: "businesses",
                          action: "update",
                          id: vendor.id,
                          value: "owner_branch_toggle",
                          payload: { branchId: branch.id },
                        })
                      }
                    >
                      {branch.operationalStatus === "open" ? "Temp close" : "Reopen"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          <p className="gd-bb-note">
            Branch lifecycle: Create (Direct or Approval Request) → Gebeta Review & Verification → Approval → Activation. One owner account manages every branch.
          </p>
        </div>
      )}

      {tab === "locations" && (
        <Panel title="Branch locations & operating schedules">
          <div className="gd-bb-map-grid">
            {branches.map((branch) => (
              <div className="gd-bb-pin-card" key={branch.id}>
                <strong><MapPin size={14} aria-hidden="true" /> {branch.name}</strong>
                <span>{branch.address}, {branch.city} ({branch.zone})</span>
                <span>GPS: {branch.coordinates ? `${branch.coordinates.lat.toFixed(4)}, ${branch.coordinates.lng.toFixed(4)}` : "Not pinned yet (demo)"}</span>
                <span><Clock3 size={13} aria-hidden="true" /> {branch.hours}</span>
                {branch.holidaySchedule && <span>Holiday: {branch.holidaySchedule}</span>}
                {branch.temporaryClosureReason && <span>Closed: {branch.temporaryClosureReason}</span>}
                <button type="button" className="gd-secondary" onClick={() => setActiveBranchId(branch.id)}>
                  Edit hours / request move
                </button>
              </div>
            ))}
          </div>
          <p className="gd-bb-note" style={{ marginTop: 10 }}>
            Location changes require Gebeta review before updating live customer map pins. Coordinates are simulated/demo until backend GPS integration.
          </p>
        </Panel>
      )}

      {tab === "documents" && (
        <Panel title="Verification & legal documents">
          <div className="gd-bb-table-wrap">
            <table className="gd-bb-table">
              <thead><tr><th>Document</th><th>Status</th><th>Expires</th><th>Version</th><th /></tr></thead>
              <tbody>
                {LEGAL_DOC_CATEGORIES.map(({ type, label }) => {
                  const rec = docs.find((d) => d.type === type);
                  return (
                    <tr key={type}>
                      <td>
                        <strong>{label}</strong>
                        {rec?.rejectionReason && <div className="gd-bb-reject" style={{ marginTop: 4 }}>{rec.rejectionReason}</div>}
                      </td>
                      <td><Badge status={rec?.status ?? "missing"} /></td>
                      <td>{rec?.expiryDate ?? "—"}</td>
                      <td>{rec ? `v${rec.version}` : "—"}</td>
                      <td>
                        <button type="button" className="gd-secondary" onClick={() => setDocModalType(type)}>
                          {rec ? "Resubmit update" : "Submit record"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="gd-bb-note" style={{ marginTop: 10 }}>
            Submissions enter pending review locally (demo — no server file upload). Gebeta administrators retain final verification authority.
          </p>
        </Panel>
      )}

      {activeBranch && (
        <BranchDetailsDrawer
          vendor={vendor}
          branch={activeBranch}
          data={data}
          isPrimaryBranch={branches[0]?.id === activeBranch.id}
          onClose={() => setActiveBranchId(null)}
        />
      )}

      {showAddBranch && (
        <div className="gd-bb-modal-backdrop" role="dialog" aria-modal="true" aria-label="Add new branch">
          <div className="gd-bb-dialog">
            <h2>Add new branch</h2>
            <div className="gd-bb-form">
              <label className="gd-bb-field">
                Creation mode
                <select value={brMode} onChange={(e) => setBrMode(e.target.value === "direct" ? "direct" : "request")}>
                  <option value="request">Approval request (recommended — inactive until verified)</option>
                  <option value="direct">Direct creation (when business meets eligibility)</option>
                </select>
              </label>
              <div className="gd-bb-form-grid">
                <label className="gd-bb-field">Branch name<input value={brName} onChange={(e) => setBrName(e.target.value)} placeholder="e.g. CMC Branch" /></label>
                <label className="gd-bb-field">Zone<input value={brZone} onChange={(e) => setBrZone(e.target.value)} placeholder="e.g. Bole" /></label>
                <label className="gd-bb-field">Phone<input value={brPhone} onChange={(e) => setBrPhone(e.target.value)} placeholder="+2519..." /></label>
                <label className="gd-bb-field">Email (optional)<input value={brEmail} onChange={(e) => setBrEmail(e.target.value)} /></label>
                <label className="gd-bb-field">Opening hours<input value={brHours} onChange={(e) => setBrHours(e.target.value)} /></label>
                <label className="gd-bb-field">Contact person<input value={brManager} onChange={(e) => setBrManager(e.target.value)} /></label>
                <label className="gd-bb-field">Latitude (optional)<input value={brLat} onChange={(e) => setBrLat(e.target.value)} placeholder="9.0192" /></label>
                <label className="gd-bb-field">Longitude (optional)<input value={brLng} onChange={(e) => setBrLng(e.target.value)} placeholder="38.7525" /></label>
              </div>
              <label className="gd-bb-field">Street address / landmark<input value={brAddress} onChange={(e) => setBrAddress(e.target.value)} /></label>
              <label className="gd-bb-field">Required branch document ref (optional)<input value={brDocRef} onChange={(e) => setBrDocRef(e.target.value)} placeholder="branch-license-2026.pdf" /></label>
              <div className="gd-bb-card-actions">
                <button type="button" className="gd-primary" onClick={submitBranch}>
                  {brMode === "direct" ? "Create branch" : "Submit approval request"}
                </button>
                <button type="button" className="gd-secondary" onClick={() => setShowAddBranch(false)}>Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showChangeReq && (
        <div className="gd-bb-modal-backdrop" role="dialog" aria-modal="true" aria-label="Request restricted change">
          <div className="gd-bb-dialog">
            <h2>Request restricted change</h2>
            <div className="gd-bb-form">
              <label className="gd-bb-field">
                Field requiring Gebeta approval
                <select value={chgField} onChange={(e) => setChgField(e.target.value)}>
                  <option value="legal business name">Legal business name</option>
                  <option value="business category">Business category</option>
                  <option value="registration number">Registration number</option>
                  <option value="headquarters address">Headquarters address</option>
                </select>
              </label>
              <label className="gd-bb-field">Requested value<input value={chgValue} onChange={(e) => setChgValue(e.target.value)} /></label>
              <label className="gd-bb-field">Reason<textarea value={chgReason} onChange={(e) => setChgReason(e.target.value)} /></label>
              <div className="gd-bb-card-actions">
                <button type="button" className="gd-primary" onClick={submitChangeRequest}>Submit request</button>
                <button type="button" className="gd-secondary" onClick={() => setShowChangeReq(false)}>Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {docModalType && (
        <div className="gd-bb-modal-backdrop" role="dialog" aria-modal="true" aria-label="Submit document">
          <div className="gd-bb-dialog">
            <h2>Submit {LEGAL_DOC_CATEGORIES.find((c) => c.type === docModalType)?.label}</h2>
            <div className="gd-bb-form">
              <label className="gd-bb-field">File name / reference (demo)<input value={docFile} onChange={(e) => setDocFile(e.target.value)} placeholder="trade-license-2026.pdf" /></label>
              <label className="gd-bb-field">Expiration date (optional)<input type="date" value={docExpiry} onChange={(e) => setDocExpiry(e.target.value)} /></label>
              <label className="gd-bb-field">Submission note<textarea value={docNote} onChange={(e) => setDocNote(e.target.value)} /></label>
              <div className="gd-bb-card-actions">
                <button type="button" className="gd-primary" onClick={submitDoc}>Submit for review</button>
                <button type="button" className="gd-secondary" onClick={() => setDocModalType(null)}>Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
