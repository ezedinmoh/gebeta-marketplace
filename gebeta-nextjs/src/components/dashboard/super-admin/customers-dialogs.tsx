import { useState } from "react";
import type { SafeCustomer } from "@/services/dashboard/customer-rules";
import { useDashboardMutation } from "../hooks";
import { ModalDialog } from "./controls";
import { InlineNotice, LoadingButton } from "./ui";

export function ChangeCustomerStatusDialog({
  customer,
  initialStatus,
  onClose,
}: {
  customer: SafeCustomer;
  initialStatus?: "active" | "suspended" | "blocked" | "pending" | "deactivated";
  onClose: () => void;
}) {
  const mutation = useDashboardMutation();
  const [status, setStatus] = useState<"active" | "suspended" | "blocked" | "pending" | "deactivated">(
    initialStatus ?? (customer.status === "suspended" ? "active" : "suspended"),
  );
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const severe = status === "blocked" || status === "deactivated";

  async function submit() {
    if (!reason.trim()) {
      setError("A reason is required for every account status change.");
      return;
    }
    if (severe && !confirmed) {
      setError("Please confirm this high-impact restriction.");
      return;
    }
    try {
      await mutation.mutateAsync({
        resource: "customers",
        action: "update",
        id: customer.id,
        value: "status",
        message: reason.trim(),
        payload: { status, reason: reason.trim(), reference: reference.trim(), expiresAt },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update status.");
    }
  }

  return (
    <ModalDialog
      title={`Account status · ${customer.name}`}
      description="Orders, payments, reviews, and support history are preserved regardless of account status."
      pending={mutation.isPending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose}>Cancel</button>
          <LoadingButton
            className={status === "active" ? "gd-primary" : "gd-sa-danger"}
            pending={mutation.isPending}
            onClick={() => void submit()}
          >
            Confirm status change
          </LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-stack">
        {error && <InlineNotice tone="danger">{error}</InlineNotice>}
        <label>New status
          <select
            value={status}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "active" || v === "suspended" || v === "blocked" || v === "pending" || v === "deactivated") setStatus(v);
            }}
          >
            <option value="active">Active</option>
            <option value="suspended">Suspended (temporary)</option>
            <option value="blocked">Blocked (policy violation)</option>
            <option value="pending">Pending verification</option>
            <option value="deactivated">Deactivated</option>
          </select>
        </label>
        <label>Reason *<textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Explain the decision clearly..." /></label>
        <label>Evidence / ticket reference (optional)<input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. TICKET-102" /></label>
        {status === "suspended" && (
          <label>Auto-expiry date (optional)<input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} /></label>
        )}
        {severe && (
          <label className="gd-sa-check-row">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            <span>I confirm applying this restriction in the demo workspace.</span>
          </label>
        )}
      </div>
    </ModalDialog>
  );
}

export function EditCustomerDialog({ customer, onClose }: { customer: SafeCustomer; onClose: () => void }) {
  const mutation = useDashboardMutation();
  const [name, setName] = useState(customer.name);
  const [email, setEmail] = useState(customer.email);
  const [phone, setPhone] = useState(customer.phone);
  const [city, setCity] = useState(customer.city ?? "Addis Ababa");
  const [lang, setLang] = useState<"EN" | "AM">(customer.preferredLanguage ?? "EN");
  const [error, setError] = useState("");

  async function save() {
    if (name.trim().length < 2) {
      setError("Enter a valid customer name.");
      return;
    }
    await mutation.mutateAsync({
      resource: "customers",
      action: "update",
      id: customer.id,
      value: "edit_profile",
      name: name.trim(),
      payload: { email, phone, city, preferredLanguage: lang },
    });
    onClose();
  }

  return (
    <ModalDialog
      title={`Edit customer · ${customer.name}`}
      description="Changes are logged in customer activity history. Passwords are never visible or editable here."
      pending={mutation.isPending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose}>Cancel</button>
          <LoadingButton className="gd-primary" pending={mutation.isPending} onClick={() => void save()}>Save changes</LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-grid">
        {error && <div className="gd-sa-span-2"><InlineNotice tone="danger">{error}</InlineNotice></div>}
        <label>Full name *<input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>City<input value={city} onChange={(e) => setCity(e.target.value)} /></label>
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Phone<input value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <label>Preferred language
          <select value={lang} onChange={(e) => setLang(e.target.value === "AM" ? "AM" : "EN")}>
            <option value="EN">English</option>
            <option value="AM">Amharic</option>
          </select>
        </label>
      </div>
    </ModalDialog>
  );
}

export function CreateCustomerDialog({ onClose }: { onClose: () => void }) {
  const mutation = useDashboardMutation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Addis Ababa");
  const [emailVerified, setEmailVerified] = useState(false);
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    if (name.trim().length < 2 || (!email.trim() && !phone.trim())) {
      setError("Enter full name and email or phone.");
      return;
    }
    await mutation.mutateAsync({
      resource: "customers",
      action: "create",
      name: name.trim(),
      payload: { email, phone, city, emailVerified, phoneVerified },
    });
    onClose();
  }

  return (
    <ModalDialog
      title="Add customer account (admin)"
      description="Creates a local demo customer record. No welcome email or SMS is sent."
      pending={mutation.isPending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose}>Cancel</button>
          <LoadingButton className="gd-primary" pending={mutation.isPending} onClick={() => void save()}>Create customer</LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-grid">
        {error && <div className="gd-sa-span-2"><InlineNotice tone="danger">{error}</InlineNotice></div>}
        <label>Full name *<input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>City<input value={city} onChange={(e) => setCity(e.target.value)} /></label>
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Phone<input value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <label className="gd-sa-check-row"><input type="checkbox" checked={emailVerified} onChange={(e) => setEmailVerified(e.target.checked)} /><span>Email verified</span></label>
        <label className="gd-sa-check-row"><input type="checkbox" checked={phoneVerified} onChange={(e) => setPhoneVerified(e.target.checked)} /><span>Phone verified</span></label>
      </div>
    </ModalDialog>
  );
}

export function CustomerNoteDialog({ customer, onClose }: { customer: SafeCustomer; onClose: () => void }) {
  const mutation = useDashboardMutation();
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  async function save() {
    if (!text.trim()) {
      setError("Enter a note before saving.");
      return;
    }
    await mutation.mutateAsync({
      resource: "customers",
      action: "update",
      id: customer.id,
      value: "note",
      message: text.trim(),
    });
    onClose();
  }

  return (
    <ModalDialog
      title={`Internal note · ${customer.name}`}
      description="Private admin-only note. Never visible to customers or businesses."
      pending={mutation.isPending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose}>Cancel</button>
          <LoadingButton className="gd-primary" pending={mutation.isPending} onClick={() => void save()}>Save note</LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-stack">
        {error && <InlineNotice tone="danger">{error}</InlineNotice>}
        <label>Note<textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Investigation details or context..." /></label>
      </div>
    </ModalDialog>
  );
}
