import { useState } from "react";
import type { BusinessLegalDocType, BusinessLegalDocument, BusinessVerificationStatus, Vendor } from "@/lib/catalog";
import type { Settlement } from "@/services/dashboard/types";
import { LEGAL_DOC_CATEGORIES, getBusinessCommissionRate, getVerificationStatus } from "@/services/dashboard/business-rules";
import { formatPrice } from "@/lib/catalog";
import { useDashboardMutation } from "../hooks";
import { ModalDialog } from "./controls";
import { InlineNotice, LoadingButton } from "./ui";

export function AddDocumentDialog({
  vendor,
  initialType,
  onClose,
}: {
  vendor: Vendor;
  initialType?: BusinessLegalDocType;
  onClose: () => void;
}) {
  const mutation = useDashboardMutation();
  const [docType, setDocType] = useState<BusinessLegalDocType>(initialType ?? "trade_license");
  const [fileName, setFileName] = useState("");
  const [reference, setReference] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  async function save() {
    try {
      await mutation.mutateAsync({
        resource: "businesses",
        action: "update",
        id: vendor.id,
        value: "doc_add",
        message: note.trim(),
        payload: {
          docType,
          fileName: fileName.trim() || `${docType}-demo.pdf`,
          reference: reference.trim(),
          issueDate,
          expiryDate,
        },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record document.");
    }
  }

  return (
    <ModalDialog
      title={`Upload legal document · ${vendor.name}`}
      description="Adds a new document version locally; previous versions and review history remain preserved."
      pending={mutation.isPending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose}>Cancel</button>
          <LoadingButton className="gd-primary" pending={mutation.isPending} onClick={() => void save()}>
            Save document version
          </LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-grid">
        {error && <div className="gd-sa-span-2"><InlineNotice tone="danger">{error}</InlineNotice></div>}
        <label className="gd-sa-span-2">
          Document category
          <select
            value={docType}
            onChange={(e) => {
              const found = LEGAL_DOC_CATEGORIES.find((c) => c.type === e.target.value);
              if (found) setDocType(found.type);
            }}
          >
            {LEGAL_DOC_CATEGORIES.map((c) => <option key={c.type} value={c.type}>{c.label}</option>)}
          </select>
        </label>
        <label>File name (demo)<input value={fileName} onChange={(e) => setFileName(e.target.value)} placeholder="license-2026.pdf" /></label>
        <label>Reference / number<input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="TIN / license ID" /></label>
        <label>Issue date<input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} /></label>
        <label>Expiry date<input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} /></label>
        <label className="gd-sa-span-2">Note<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Demo upload note..." /></label>
        <div className="gd-sa-span-2"><InlineNotice tone="info">No file is uploaded to a server in demo mode.</InlineNotice></div>
      </div>
    </ModalDialog>
  );
}

export function ReviewDocumentDialog({
  vendor,
  doc,
  onClose,
}: {
  vendor: Vendor;
  doc: BusinessLegalDocument;
  onClose: () => void;
}) {
  const mutation = useDashboardMutation();
  const [status, setStatus] = useState<"verified" | "rejected" | "pending" | "expired">("verified");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  async function save() {
    if (status === "rejected" && !reason.trim()) {
      setError("Provide a rejection reason or request resubmission details.");
      return;
    }
    try {
      await mutation.mutateAsync({
        resource: "businesses",
        action: "update",
        id: vendor.id,
        value: "doc_review",
        message: reason.trim(),
        payload: { docType: doc.type, status, reason: reason.trim() },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not review document.");
    }
  }

  return (
    <ModalDialog
      title={`Review · ${doc.label}`}
      description={`Current version v${doc.version} · ${doc.fileName ?? "No file attached (demo)"}`}
      pending={mutation.isPending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose}>Cancel</button>
          <LoadingButton
            className={status === "rejected" ? "gd-sa-danger" : "gd-primary"}
            pending={mutation.isPending}
            onClick={() => void save()}
          >
            Save decision
          </LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-stack">
        {error && <InlineNotice tone="danger">{error}</InlineNotice>}
        <label>
          Decision
          <select
            value={status}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "verified" || v === "rejected" || v === "pending" || v === "expired") setStatus(v);
            }}
          >
            <option value="verified">Mark as verified</option>
            <option value="rejected">Reject / request resubmission</option>
            <option value="pending">Keep pending review</option>
            <option value="expired">Mark as expired</option>
          </select>
        </label>
        <label>
          Reviewer note {status === "rejected" ? "*" : "(optional)"}
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Explain what was verified or needs correction..." />
        </label>
      </div>
    </ModalDialog>
  );
}

export function VerificationDecisionDialog({
  vendor,
  onClose,
}: {
  vendor: Vendor;
  onClose: () => void;
}) {
  const mutation = useDashboardMutation();
  const [decision, setDecision] = useState<BusinessVerificationStatus>(getVerificationStatus(vendor));
  const [reason, setReason] = useState("");
  const [nextReviewDate, setNextReviewDate] = useState(vendor.nextReviewDate ?? "");
  const [error, setError] = useState("");

  async function save() {
    if (decision === "rejected" && !reason.trim()) {
      setError("A reason is required when rejecting verification.");
      return;
    }
    try {
      await mutation.mutateAsync({
        resource: "businesses",
        action: "update",
        id: vendor.id,
        value: "verification_decision",
        message: reason.trim(),
        payload: { decision, reason: reason.trim(), nextReviewDate },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record verification decision.");
    }
  }

  return (
    <ModalDialog
      title={`Verification decision · ${vendor.name}`}
      description="Verification is recorded separately from account and operational status."
      pending={mutation.isPending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose}>Cancel</button>
          <LoadingButton
            className={decision === "rejected" ? "gd-sa-danger" : "gd-primary"}
            pending={mutation.isPending}
            onClick={() => void save()}
          >
            Confirm decision
          </LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-stack">
        {error && <InlineNotice tone="danger">{error}</InlineNotice>}
        <label>
          Verification status
          <select
            value={decision}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "approved" || v === "pending" || v === "rejected" || v === "expired") setDecision(v);
            }}
          >
            <option value="approved">Approved / Verified</option>
            <option value="pending">Pending additional documents</option>
            <option value="rejected">Rejected</option>
            <option value="expired">Expired</option>
          </select>
        </label>
        <label>
          Next review date (optional)
          <input type="date" value={nextReviewDate} onChange={(e) => setNextReviewDate(e.target.value)} />
        </label>
        <label>
          Reviewer note / reason {decision === "rejected" ? "*" : ""}
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
      </div>
    </ModalDialog>
  );
}

export function CommissionSettingsDialog({
  vendor,
  defaultRate,
  onClose,
}: {
  vendor: Vendor;
  defaultRate: number;
  onClose: () => void;
}) {
  const mutation = useDashboardMutation();
  const current = getBusinessCommissionRate(vendor, defaultRate);
  const [rate, setRate] = useState(String(current));
  const [effectiveDate, setEffectiveDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const numeric = Number(rate);
  const sampleSubtotal = 1000;
  const sampleFee = Number.isFinite(numeric) ? Math.round(sampleSubtotal * (numeric / 100)) : 0;

  async function save() {
    if (!Number.isFinite(numeric) || numeric < 0 || numeric > 50) {
      setError("Commission rate must be between 0% and 50%.");
      return;
    }
    try {
      await mutation.mutateAsync({
        resource: "businesses",
        action: "update",
        id: vendor.id,
        value: "commission",
        amount: numeric,
        message: reason.trim(),
        payload: { effectiveDate, reason: reason.trim() },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update commission.");
    }
  }

  return (
    <ModalDialog
      title={`Commission settings · ${vendor.name}`}
      description="Changes are effective-dated and preserved in commission history."
      pending={mutation.isPending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose}>Cancel</button>
          <LoadingButton className="gd-primary" pending={mutation.isPending} onClick={() => void save()}>
            Save commission
          </LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-stack">
        {error && <InlineNotice tone="danger">{error}</InlineNotice>}
        <label>Commission percentage (0–50%)<input type="number" min={0} max={50} step="0.5" value={rate} onChange={(e) => setRate(e.target.value)} /></label>
        <label>Effective date<input type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} /></label>
        <label>Reason / policy note<textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Promotional onboarding tier" /></label>
        <InlineNotice tone="info">
          On a {formatPrice(sampleSubtotal)} food subtotal, Gebeta earns {formatPrice(sampleFee)} and the business earns {formatPrice(sampleSubtotal - sampleFee)} (excluding delivery fees &amp; refunds).
        </InlineNotice>
      </div>
    </ModalDialog>
  );
}

export function PayoutReviewDialog({
  vendor,
  settlement,
  onClose,
}: {
  vendor: Vendor;
  settlement: Settlement;
  onClose: () => void;
}) {
  const mutation = useDashboardMutation();
  const [decision, setDecision] = useState<"approve" | "reject">("approve");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  async function save() {
    if (decision === "reject" && !reason.trim()) {
      setError("Enter a reason when rejecting/holding a payout.");
      return;
    }
    try {
      await mutation.mutateAsync({
        resource: "businesses",
        action: "update",
        id: vendor.id,
        value: "payout_review",
        message: reason.trim(),
        payload: { settlementId: settlement.id, decision, reason: reason.trim() },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not review payout.");
    }
  }

  return (
    <ModalDialog
      title={`Review payout · ${formatPrice(settlement.amount)}`}
      description={`Settlement ${settlement.id} for ${vendor.name}`}
      pending={mutation.isPending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose}>Cancel</button>
          <LoadingButton
            className={decision === "reject" ? "gd-sa-danger" : "gd-primary"}
            pending={mutation.isPending}
            onClick={() => void save()}
          >
            {decision === "approve" ? "Approve (demo ledger)" : "Return to review"}
          </LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-stack">
        {error && <InlineNotice tone="danger">{error}</InlineNotice>}
        <label>
          Decision
          <select value={decision} onChange={(e) => setDecision(e.target.value === "reject" ? "reject" : "approve")}>
            <option value="approve">Approve payout (demo ledger only)</option>
            <option value="reject">Reject / hold for review</option>
          </select>
        </label>
        <label>
          Reason / note {decision === "reject" ? "*" : "(optional)"}
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        <InlineNotice tone="warning">
          Demo workspace only: approving updates the local ledger status and does not transfer funds through a bank or payment gateway.
        </InlineNotice>
      </div>
    </ModalDialog>
  );
}
