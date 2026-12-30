import { useState } from "react";
import type {
  BusinessAccountStatus,
  OwnerAccountStatus,
  Vendor,
} from "@/lib/catalog";
import {
  getAccountStatus,
  getBusinessCommissionRate,
  getBusinessOwnerSummary,
  type SafeAccountRef,
} from "@/services/dashboard/business-rules";
import { useDashboardMutation } from "../hooks";
import { ModalDialog } from "./controls";
import { InlineNotice, LoadingButton } from "./ui";

export function ManageOwnerDialog({
  vendor,
  accounts,
  onClose,
}: {
  vendor: Vendor;
  accounts: ReadonlyArray<SafeAccountRef>;
  onClose: () => void;
}) {
  const mutation = useDashboardMutation();
  const initial = getBusinessOwnerSummary(vendor, accounts);
  const [name, setName] = useState(initial.name);
  const [email, setEmail] = useState(initial.email === "—" ? "" : initial.email);
  const [phone, setPhone] = useState(initial.phone === "—" ? "" : initial.phone);
  const [altContact, setAltContact] = useState(initial.altContact);
  const [address, setAddress] = useState(initial.address);
  const [idReference, setIdReference] = useState(initial.idReference);
  const [accountStatus, setAccountStatus] = useState<OwnerAccountStatus>(initial.accountStatus);
  const [emailVerified, setEmailVerified] = useState(initial.emailVerified);
  const [phoneVerified, setPhoneVerified] = useState(initial.phoneVerified);
  const [identityVerified, setIdentityVerified] = useState(initial.identityVerified);
  const [error, setError] = useState("");

  async function save() {
    if (!name.trim()) {
      setError("Owner name is required.");
      return;
    }
    try {
      await mutation.mutateAsync({
        resource: "businesses",
        action: "update",
        id: vendor.id,
        value: "owner_update",
        payload: {
          subAction: "save",
          name,
          email,
          phone,
          altContact,
          address,
          idReference,
          accountStatus,
          emailVerified,
          phoneVerified,
          identityVerified,
        },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update owner.");
    }
  }

  return (
    <ModalDialog
      title={`Manage Owner · ${vendor.name}`}
      description="Owner account status is managed independently from business status."
      size="wide"
      pending={mutation.isPending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose}>Cancel</button>
          <LoadingButton className="gd-primary" pending={mutation.isPending} onClick={() => void save()}>
            Save owner
          </LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-grid">
        {error && <div className="gd-sa-span-2"><InlineNotice tone="danger">{error}</InlineNotice></div>}
        <label>Full name<input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Account status
          <select
            value={accountStatus}
            onChange={(e) => {
              const v = e.target.value;
              if (
                v === "active" ||
                v === "pending" ||
                v === "restricted" ||
                v === "suspended" ||
                v === "deactivated"
              ) {
                setAccountStatus(v);
              }
            }}
          >
            <option value="active">Active</option>
            <option value="pending">Pending</option>
            <option value="restricted">Restricted</option>
            <option value="suspended">Suspended</option>
            <option value="deactivated">Deactivated</option>
          </select>
        </label>
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Phone<input value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <label>Alternative contact<input value={altContact} onChange={(e) => setAltContact(e.target.value)} /></label>
        <label>ID reference<input value={idReference} onChange={(e) => setIdReference(e.target.value)} /></label>
        <label className="gd-sa-span-2">Address<input value={address} onChange={(e) => setAddress(e.target.value)} /></label>
        <label className="gd-sa-check-row"><input type="checkbox" checked={emailVerified} onChange={(e) => setEmailVerified(e.target.checked)} /><span>Email verified</span></label>
        <label className="gd-sa-check-row"><input type="checkbox" checked={phoneVerified} onChange={(e) => setPhoneVerified(e.target.checked)} /><span>Phone verified</span></label>
        <label className="gd-sa-check-row"><input type="checkbox" checked={identityVerified} onChange={(e) => setIdentityVerified(e.target.checked)} /><span>Identity verified</span></label>
        <div className="gd-sa-span-2">
          <InlineNotice tone="info">Passwords are never displayed. Security actions below only log local demo events.</InlineNotice>
        </div>
      </div>
    </ModalDialog>
  );
}

export function ChangeBusinessStatusDialog({
  vendor,
  initialStatus,
  onClose,
}: {
  vendor: Vendor;
  initialStatus?: BusinessAccountStatus;
  onClose: () => void;
}) {
  const mutation = useDashboardMutation();
  const current = getAccountStatus(vendor);
  const [target, setTarget] = useState<BusinessAccountStatus>(
    initialStatus ?? (current === "suspended" ? "active" : "suspended"),
  );
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const destructive = target === "suspended" || target === "closed" || target === "rejected";

  async function submit() {
    if (destructive && !reason.trim()) {
      setError("A reason is required for suspending, rejecting, or closing a business.");
      return;
    }
    if (destructive && !confirmed) {
      setError("Please confirm this high-impact action.");
      return;
    }
    try {
      await mutation.mutateAsync({
        resource: "businesses",
        action: "update",
        id: vendor.id,
        value: "status",
        message: reason.trim(),
        payload: { status: target, reason: reason.trim() },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change status.");
    }
  }

  return (
    <ModalDialog
      title={`Change status · ${vendor.name}`}
      description="Account status is independent from owner account status and verification. Historical orders and financial records are preserved."
      pending={mutation.isPending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose}>Cancel</button>
          <LoadingButton
            className={destructive ? "gd-sa-danger" : "gd-primary"}
            pending={mutation.isPending}
            onClick={() => void submit()}
          >
            Update status
          </LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-stack">
        {error && <InlineNotice tone="danger">{error}</InlineNotice>}
        <label>
          New account status
          <select
            value={target}
            onChange={(e) => {
              const v = e.target.value;
              if (
                v === "active" ||
                v === "pending" ||
                v === "incomplete" ||
                v === "rejected" ||
                v === "suspended" ||
                v === "closed"
              ) {
                setTarget(v);
              }
            }}
          >
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="closed">Closed / Deactivated</option>
            <option value="incomplete">Incomplete</option>
            <option value="rejected">Rejected</option>
            <option value="pending">Pending</option>
          </select>
        </label>
        <label>
          Reason {destructive ? "*" : "(optional)"}
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Explain why this status is changing..." />
        </label>
        {destructive && (
          <label className="gd-sa-check-row">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            <span>I understand this hides the storefront and blocks new orders (demo state).</span>
          </label>
        )}
        <p className="gd-sa-kpi-note">Current commission rate: {getBusinessCommissionRate(vendor)}% (preserved).</p>
      </div>
    </ModalDialog>
  );
}

export function BusinessNoteDialog({ vendor, onClose }: { vendor: Vendor; onClose: () => void }) {
  const mutation = useDashboardMutation();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  async function save() {
    if (!note.trim()) {
      setError("Enter a note before saving.");
      return;
    }
    try {
      await mutation.mutateAsync({
        resource: "businesses",
        action: "update",
        id: vendor.id,
        value: "note",
        message: note.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save note.");
    }
  }

  return (
    <ModalDialog
      title={`Add internal note · ${vendor.name}`}
      description="Visible only to the internal Gebeta team."
      pending={mutation.isPending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose}>Cancel</button>
          <LoadingButton className="gd-primary" pending={mutation.isPending} onClick={() => void save()}>
            Save note
          </LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-stack">
        {error && <InlineNotice tone="danger">{error}</InlineNotice>}
        <label>
          Note
          <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add context for fellow admins..." />
        </label>
      </div>
    </ModalDialog>
  );
}
