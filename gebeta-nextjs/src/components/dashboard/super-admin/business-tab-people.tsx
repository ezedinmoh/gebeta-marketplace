import { useState } from "react";
import { CheckCircle2, Download, Eye, KeyRound, LogOut, ShieldAlert, Upload } from "lucide-react";
import { toast } from "sonner";
import type { BusinessLegalDocument, Vendor } from "@/lib/catalog";
import {
  getBusinessOwnerSummary,
  getEffectiveBranches,
  getEffectiveLegalDocuments,
  getStorefrontStatus,
  getVerificationStatus,
  isDocumentExpiringSoon,
} from "@/services/dashboard/business-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import { useDashboardMutation } from "../hooks";
import { DetailList, dateLabel } from "./page-utils";
import { EmptyState, InlineNotice, SectionPanel, Status } from "./ui";

export function BusinessOwnerTab({
  vendor,
  data,
  onEditOwner,
}: {
  vendor: Vendor;
  data: DashboardData;
  onEditOwner: () => void;
}) {
  const mutation = useDashboardMutation();
  const owner = getBusinessOwnerSummary(vendor, data.accounts);
  const [ownerNote, setOwnerNote] = useState("");

  async function runOwnerSecurity(subAction: "reset_password" | "revoke_sessions") {
    await mutation.mutateAsync({
      resource: "businesses",
      action: "update",
      id: vendor.id,
      value: "owner_update",
      payload: { subAction },
    });
  }

  async function addOwnerNote() {
    if (!ownerNote.trim()) return;
    await mutation.mutateAsync({
      resource: "businesses",
      action: "update",
      id: vendor.id,
      value: "owner_update",
      message: ownerNote.trim(),
      payload: { subAction: "note" },
    });
    setOwnerNote("");
  }

  return (
    <div className="gd-sa-page-stack">
      <InlineNotice tone="info">
        Owner account status is independent from business status. Passwords are never displayed, and security actions below are local demo records only.
      </InlineNotice>
      <div className="gd-sa-grid-2">
        <SectionPanel
          title="Owner profile"
          action={<button type="button" className="gd-primary" onClick={onEditOwner}>Edit owner</button>}
        >
          <div className="gd-sa-badge-row gd-sa-spacer-xs">
            <Status domain="account" value={owner.accountStatus} />
            <Status domain="verification" value={owner.identityDocStatus} />
          </div>
          <DetailList
            items={[
              ["Full name", owner.name],
              ["Email", `${owner.email} ${owner.emailVerified ? "· Verified" : "· Unverified"}`],
              ["Phone", `${owner.phone} ${owner.phoneVerified ? "· Verified" : "· Unverified"}`],
              ["Alternative contact", owner.altContact || "—"],
              ["Address", owner.address || "—"],
              ["ID reference", owner.idReference],
              ["Identity verified", owner.identityVerified ? "Yes" : "No"],
              ["Account created", owner.createdAt ? dateLabel(owner.createdAt) : "—"],
            ]}
          />
        </SectionPanel>

        <SectionPanel title="Account security & sessions">
          <DetailList
            items={[
              ["Last login", owner.lastLogin ? dateLabel(owner.lastLogin) : "Not recorded (demo)"],
              ["Failed attempts", owner.failedAttempts],
              ["Active sessions", owner.activeSessions],
            ]}
          />
          <div className="gd-sa-quick-actions gd-sa-spacer-sm">
            <button type="button" className="gd-secondary" disabled={mutation.isPending} onClick={() => void runOwnerSecurity("reset_password")}>
              <KeyRound size={14} aria-hidden="true" /> Reset password (demo)
            </button>
            <button type="button" className="gd-sa-danger" disabled={mutation.isPending} onClick={() => void runOwnerSecurity("revoke_sessions")}>
              <LogOut size={14} aria-hidden="true" /> Revoke sessions (demo)
            </button>
          </div>
          {owner.securityEvents.length > 0 && (
            <div className="gd-sa-event-list gd-sa-spacer-sm">
              {owner.securityEvents.map((ev) => (
                <div className="gd-sa-event-item" key={ev.id}>
                  <strong>{ev.label}</strong>
                  <small>{dateLabel(ev.timestamp)}</small>
                </div>
              ))}
            </div>
          )}
        </SectionPanel>
      </div>

      <SectionPanel title="Internal owner notes">
        <div className="gd-sa-inline-form">
          <input value={ownerNote} onChange={(e) => setOwnerNote(e.target.value)} placeholder="Add internal note about this owner..." />
          <button type="button" className="gd-secondary" disabled={!ownerNote.trim() || mutation.isPending} onClick={() => void addOwnerNote()}>
            Save note
          </button>
        </div>
        {owner.notes.length ? (
          <div className="gd-sa-event-list gd-sa-spacer-sm">
            {owner.notes.map((n) => (
              <div className="gd-sa-event-item" key={n.id}>
                <p>{n.text}</p>
                <small>{n.author} · {dateLabel(n.createdAt)}</small>
              </div>
            ))}
          </div>
        ) : (
          <p className="gd-sa-kpi-note gd-sa-spacer-xs">No owner notes recorded yet.</p>
        )}
      </SectionPanel>
    </div>
  );
}

export function BusinessVerificationTab({
  vendor,
  onOpenDecision,
  onAddDoc,
  onReviewDoc,
}: {
  vendor: Vendor;
  onOpenDecision: () => void;
  onAddDoc: (doc?: BusinessLegalDocument) => void;
  onReviewDoc: (doc: BusinessLegalDocument) => void;
}) {
  const [nowMs] = useState(() => Date.now());
  const docs = getEffectiveLegalDocuments(vendor);
  const branches = getEffectiveBranches(vendor);
  const overall = getVerificationStatus(vendor);
  const events = vendor.verificationEvents ?? [];
  const expiringDocs = docs.filter((d) => isDocumentExpiringSoon(d.expiryDate, nowMs, 30));

  function downloadDocMeta(doc: BusinessLegalDocument) {
    const content = JSON.stringify(
      {
        business: vendor.name,
        document: doc.label,
        scope: doc.scope ?? "business",
        status: doc.status,
        reference: doc.reference ?? "",
        fileName: doc.fileName ?? "none (demo)",
        issueDate: doc.issueDate ?? "",
        expiryDate: doc.expiryDate ?? "",
        version: doc.version,
        reviewer: doc.reviewer ?? "",
      },
      null,
      2,
    );
    const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${doc.id}-metadata.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded document metadata (demo record)");
  }

  return (
    <div className="gd-sa-page-stack">
      {expiringDocs.length > 0 && (
        <InlineNotice tone="warning">
          {expiringDocs.length} document(s) expiring within 30 days: {expiringDocs.map((d) => d.label).join(", ")}.
        </InlineNotice>
      )}
      <SectionPanel
        title="Verification overview"
        description="Business-level and branch-level verification remain distinguishable."
        action={
          <div className="gd-sa-badge-row">
            <button type="button" className="gd-secondary" onClick={() => onAddDoc()}>
              <Upload size={14} aria-hidden="true" /> Upload document
            </button>
            <button type="button" className="gd-primary" onClick={onOpenDecision}>
              Verification decision
            </button>
          </div>
        }
      >
        <div className="gd-sa-badge-row gd-sa-spacer-xs">
          <Status domain="verification" value={overall} />
        </div>
        <DetailList
          items={[
            ["Last reviewed", vendor.lastReviewedAt ? dateLabel(vendor.lastReviewedAt) : "Not recorded"],
            ["Reviewer", vendor.lastReviewedBy ?? "—"],
            ["Next review date", vendor.nextReviewDate ?? "—"],
            ["Business docs verified", `${docs.filter((d) => d.status === "verified").length} / ${docs.length}`],
            ["Branches verified", `${branches.filter((b) => (b.verificationStatus ?? overall) === "approved").length} / ${branches.length}`],
          ]}
        />
      </SectionPanel>

      <SectionPanel title="Business legal documents (7 categories)" description="Version history is preserved on every upload and review decision.">
        <div className="gd-sa-doc-list">
          {docs.map((doc) => {
            const expiring = isDocumentExpiringSoon(doc.expiryDate, nowMs, 30);
            return (
              <div className="gd-sa-doc-row" key={doc.id}>
                <div>
                  <div className="gd-sa-badge-row">
                    {doc.status === "verified" ? (
                      <CheckCircle2 size={16} color="var(--gd-green)" aria-hidden="true" />
                    ) : (
                      <ShieldAlert size={16} aria-hidden="true" />
                    )}
                    <strong>{doc.label}</strong>
                    <Status domain="verification" value={doc.status} />
                    {expiring && <Status value="high" />}
                    <small>v{doc.version} · {doc.scope === "branch" ? "Branch" : "Business"}</small>
                  </div>
                  <small>
                    {doc.fileName ?? "No file attached (demo)"}
                    {doc.reference ? ` · Ref: ${doc.reference}` : ""}
                    {doc.issueDate ? ` · Issued: ${doc.issueDate}` : ""}
                    {doc.expiryDate ? ` · Expires: ${doc.expiryDate}` : ""}
                    {doc.reviewer ? ` · Reviewed by ${doc.reviewer}` : ""}
                  </small>
                  {doc.rejectionReason && <p className="gd-sa-text-danger">Reason: {doc.rejectionReason}</p>}
                </div>
                <div className="gd-sa-badge-row">
                  <button type="button" className="gd-secondary" onClick={() => downloadDocMeta(doc)}>
                    <Download size={13} aria-hidden="true" /> Metadata
                  </button>
                  <button type="button" className="gd-secondary" onClick={() => onAddDoc(doc)}>Replace</button>
                  <button type="button" className="gd-primary" onClick={() => onReviewDoc(doc)}>Review</button>
                </div>
              </div>
            );
          })}
        </div>
      </SectionPanel>

      <SectionPanel title="Branch-level verification status">
        <div className="gd-sa-doc-list">
          {branches.map((branch) => (
            <div className="gd-sa-doc-row" key={branch.id}>
              <div>
                <strong>{branch.name}</strong>
                <small>{branch.address} · {branch.zone}</small>
              </div>
              <Status domain="verification" value={branch.verificationStatus ?? overall} />
            </div>
          ))}
        </div>
      </SectionPanel>

      <SectionPanel title="Verification history">
        {events.length ? (
          <div className="gd-sa-event-list">
            {events.map((ev) => (
              <div className="gd-sa-event-item" key={ev.id}>
                <strong>{ev.action}</strong>
                {ev.reason && <p>{ev.reason}</p>}
                <small>{ev.actor} · {dateLabel(ev.timestamp)}</small>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState compact title="No verification events yet" text="Approvals, rejections, and document reviews will be recorded here." />
        )}
      </SectionPanel>
    </div>
  );
}

export function BusinessInfoTab({
  vendor,
  onEdit,
  onPreview,
}: {
  vendor: Vendor;
  onEdit: () => void;
  onPreview: () => void;
}) {
  return (
    <div className="gd-sa-page-stack">
      <div className="gd-sa-grid-2">
        <SectionPanel
          title="General information"
          action={<button type="button" className="gd-primary" onClick={onEdit}>Edit profile</button>}
        >
          <DetailList
            items={[
              ["Business name", vendor.name],
              ["Business ID", vendor.id],
              ["Category", vendor.category],
              ["Cuisine type", vendor.cuisineType || "—"],
              ["Registration #", vendor.registrationNumber || "—"],
              ["Phone", vendor.phone || "—"],
              ["Email", vendor.email || "—"],
              ["Description", vendor.description],
            ]}
          />
        </SectionPanel>

        <SectionPanel
          title="Location & delivery zone"
          action={<button type="button" className="gd-secondary" onClick={onPreview}><Eye size={14} aria-hidden="true" /> View as Customer</button>}
        >
          <DetailList
            items={[
              ["Country", "Ethiopia"],
              ["City", vendor.city ?? "Addis Ababa"],
              ["Sub-city / district", vendor.subCity || "—"],
              ["Street address", vendor.address ?? vendor.location],
              ["Delivery zone", vendor.zone || "—"],
              ["Coordinates", vendor.coordinates ? `${vendor.coordinates.lat}, ${vendor.coordinates.lng}` : "Not set"],
            ]}
          />
        </SectionPanel>
      </div>

      <div className="gd-sa-grid-2">
        <SectionPanel title="Operating schedule">
          <DetailList
            items={[
              ["Hours", vendor.hours],
              ["Operating days", (vendor.operatingDays ?? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]).join(", ")],
              ["Holiday / special schedule", vendor.holidayNote || "Standard schedule"],
              ["Closure note", vendor.temporaryClosureReason || "None"],
            ]}
          />
        </SectionPanel>

        <SectionPanel title="Storefront & order settings">
          <DetailList
            items={[
              ["Minimum order", `${vendor.minOrderAmount ?? 100} ETB`],
              ["Estimated prep time", `${vendor.prepMinutes ?? 20} min`],
              ["Auto-accept orders", vendor.autoAccept ? "Enabled (demo flag)" : "Disabled"],
              ["Storefront visibility", getStorefrontStatus(vendor)],
              ["Featured business", vendor.featured ? "Yes" : "No"],
            ]}
          />
        </SectionPanel>
      </div>
    </div>
  );
}
