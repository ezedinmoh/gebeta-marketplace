import { useState } from "react";
import type { Rider } from "@/services/types";
import { useDashboardMutation } from "../hooks";
import { ModalDialog } from "./controls";
import { InlineNotice, LoadingButton } from "./ui";

export function RegisterRiderModal({ zones, onClose }: { zones: string[]; onClose: () => void }) {
  const mutation = useDashboardMutation();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [zone, setZone] = useState(zones[0] ?? "Bole");
  const [vehicleType, setVehicleType] = useState<"motorcycle" | "bicycle" | "car" | "other">("motorcycle");
  const [brandModel, setBrandModel] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [error, setError] = useState("");

  async function submit() {
    if (name.trim().length < 2 || !phone.trim()) {
      setError("Full name and phone number are required.");
      return;
    }
    try {
      await mutation.mutateAsync({
        resource: "riders",
        action: "create",
        name: name.trim(),
        payload: {
          phone: phone.trim(),
          email: email.trim(),
          address: address.trim(),
          emergencyContact: emergencyContact.trim(),
          zone,
          vehicleType,
          brandModel: brandModel.trim() || "Standard Vehicle",
          plateNumber: plateNumber.trim(),
        },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not register rider.");
    }
  }

  return (
    <ModalDialog
      title="Register rider (admin-direct)"
      description="No public self-registration. New riders start as pending verification and cannot receive dispatch orders until mandatory documents are verified."
      size="wide"
      pending={mutation.isPending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose}>Cancel</button>
          <LoadingButton className="gd-primary" pending={mutation.isPending} onClick={() => void submit()}>
            Register rider
          </LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-grid">
        {error && <div className="gd-sa-span-2"><InlineNotice tone="danger">{error}</InlineNotice></div>}
        <label>Full legal name *<input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Phone number *<input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+251 9..." /></label>
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Primary delivery zone
          <select value={zone} onChange={(e) => setZone(e.target.value)}>
            {(zones.length ? zones : ["Bole", "Kazanchis", "Piassa", "CMC"]).map((z) => (
              <option key={z} value={z}>{z}</option>
            ))}
          </select>
        </label>
        <label>Address<input value={address} onChange={(e) => setAddress(e.target.value)} /></label>
        <label>Emergency contact<input value={emergencyContact} onChange={(e) => setEmergencyContact(e.target.value)} /></label>
        <label>Initial vehicle type
          <select
            value={vehicleType}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "motorcycle" || v === "bicycle" || v === "car" || v === "other") setVehicleType(v);
            }}
          >
            <option value="motorcycle">Motorcycle</option>
            <option value="bicycle">Bicycle</option>
            <option value="car">Car</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label>Brand &amp; model<input value={brandModel} onChange={(e) => setBrandModel(e.target.value)} placeholder="e.g. Bajaj Boxer" /></label>
        <label className="gd-sa-span-2">Registration / plate number<input value={plateNumber} onChange={(e) => setPlateNumber(e.target.value)} placeholder="Auto-generated if blank" /></label>
      </div>
    </ModalDialog>
  );
}

export function RiderStatusDialog({
  rider,
  activeDeliveries,
  onClose,
}: {
  rider: Rider;
  activeDeliveries: number;
  onClose: () => void;
}) {
  const mutation = useDashboardMutation();
  const [accountStatus, setAccountStatus] = useState<"active" | "suspended" | "pending" | "deactivated">(
    rider.active ? "suspended" : "active",
  );
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (!reason.trim()) {
      setError("A reason is required for every rider status change.");
      return;
    }
    if (accountStatus !== "active" && !confirmed) {
      setError("Please confirm this restriction.");
      return;
    }
    await mutation.mutateAsync({
      resource: "riders",
      action: "update",
      id: rider.id,
      value: "status",
      message: reason.trim(),
      payload: { accountStatus, reason: reason.trim() },
    });
    onClose();
  }

  return (
    <ModalDialog
      title={`Rider status · ${rider.name}`}
      description="Restrictions block new dispatch assignments but preserve historical delivery records."
      pending={mutation.isPending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose}>Cancel</button>
          <LoadingButton
            className={accountStatus === "active" ? "gd-primary" : "gd-sa-danger"}
            pending={mutation.isPending}
            onClick={() => void submit()}
          >
            Confirm update
          </LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-stack">
        {activeDeliveries > 0 && accountStatus !== "active" && (
          <InlineNotice tone="warning">
            This rider currently has <strong>{activeDeliveries} active delivery(ies)</strong>. Reassign or resolve them in the Delivery module before disrupting active work.
          </InlineNotice>
        )}
        {error && <InlineNotice tone="danger">{error}</InlineNotice>}
        <label>Account status
          <select
            value={accountStatus}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "active" || v === "suspended" || v === "pending" || v === "deactivated") setAccountStatus(v);
            }}
          >
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="pending">Pending verification</option>
            <option value="deactivated">Deactivated</option>
          </select>
        </label>
        <label>Reason *<textarea value={reason} onChange={(e) => setReason(e.target.value)} /></label>
        {accountStatus !== "active" && (
          <label className="gd-sa-check-row">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            <span>I confirm applying this restriction locally (demo state).</span>
          </label>
        )}
      </div>
    </ModalDialog>
  );
}
