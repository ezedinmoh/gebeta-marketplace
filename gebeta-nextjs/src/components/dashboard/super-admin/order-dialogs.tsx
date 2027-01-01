import { useId, useState, type ChangeEvent, type FormEvent } from "react";
import { Bike, LocateFixed, MapPin } from "lucide-react";
import { LiveDeliveryMap } from "@/components/tracking/live-delivery-map";
import { TrackingMapDialog } from "@/components/tracking/tracking-map-dialog";
import { formatPrice } from "@/lib/catalog";
import { displayOrderNumber } from "@/lib/order-status";
import {
  CANCELLATION_REASONS,
  REFUND_REASONS,
  eligibleRiders,
  orderGrandTotal,
  riderActiveLoad,
} from "@/services/dashboard/order-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import type { Order } from "@/services/types";
import { ModalDialog } from "./controls";
import { FormField, InlineNotice, LoadingButton, Status } from "./ui";
export { OrderStatusConfirmDialog, ReceiptPreviewModal } from "./order-receipt-dialog";

/** 1. Cancel Order Modal (single or bulk eligible orders). */
export function CancelOrderModal({
  count,
  subjectLabel,
  pending,
  error,
  onClose,
  onConfirm,
}: {
  count: number;
  subjectLabel: string;
  pending: boolean;
  error?: string;
  onClose: () => void;
  onConfirm: (reason: string, explanation: string) => void;
}) {
  const formId = useId();
  const reasonId = useId();
  const noteId = useId();
  const checkId = useId();
  const [reason, setReason] = useState("");
  const [explanation, setExplanation] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [localError, setLocalError] = useState("");
  const dirty = reason.length > 0 || explanation.trim().length > 0;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reason) {
      setLocalError("Choose a cancellation reason.");
      return;
    }
    if (!confirmed) {
      setLocalError("Confirm cancellation before continuing.");
      return;
    }
    setLocalError("");
    onConfirm(reason, explanation.trim());
  }

  return (
    <ModalDialog
      title={count > 1 ? `Cancel ${count} eligible orders?` : `Cancel ${subjectLabel}?`}
      description="This records the cancellation reason and administrator in the order timeline and activity log (demo only — no customer message or payment reversal is sent)."
      dirty={dirty}
      pending={pending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" disabled={pending} onClick={onClose}>
            Go back
          </button>
          <LoadingButton
            type="submit"
            form={formId}
            pending={pending}
            className="gd-sa-danger"
          >
            Confirm cancellation
          </LoadingButton>
        </>
      }
    >
      <form id={formId} className="gd-sa-form-stack" onSubmit={submit}>
        {(localError || error) && (
          <InlineNotice tone="danger">{localError || error}</InlineNotice>
        )}
        <FormField label="Cancellation reason" htmlFor={reasonId} required>
          <select
            id={reasonId}
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              setLocalError("");
            }}
          >
            <option value="">Select a reason…</option>
            {CANCELLATION_REASONS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </FormField>
        <FormField
          label="Additional explanation"
          htmlFor={noteId}
          hint="Recorded internally on the order timeline."
          charCount={explanation.length}
          maxLength={240}
        >
          <textarea
            id={noteId}
            maxLength={240}
            value={explanation}
            placeholder="Optional context for finance or operations…"
            onChange={(event) => setExplanation(event.target.value)}
          />
        </FormField>
        <label className="gd-sa-check-label" htmlFor={checkId}>
          <input
            id={checkId}
            type="checkbox"
            checked={confirmed}
            onChange={(event) => {
              setConfirmed(event.target.checked);
              setLocalError("");
            }}
          />
          <span>
            I understand {count > 1 ? `these ${count} orders` : "this order"} will move to the terminal
            cancelled state.
          </span>
        </label>
      </form>
    </ModalDialog>
  );
}

/** 2. Assign / Reassign Rider Modal (eligible active riders only). */
export function AssignRiderModal({
  order,
  data,
  pending,
  error,
  onClose,
  onConfirm,
}: {
  order: Order;
  data: DashboardData;
  pending: boolean;
  error?: string;
  onClose: () => void;
  onConfirm: (
    riderId: string,
    reason: string,
    initialGps?: { lat: number; lng: number; accuracy: number | null } | null,
  ) => void;
}) {
  const formId = useId();
  const reasonId = useId();
  const riders = eligibleRiders(data.riders);
  const isReassign = Boolean(order.rider_id);
  const [riderId, setRiderId] = useState(order.rider_id ?? "");
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState("");
  const [mapExpanded, setMapExpanded] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<"idle" | "detecting" | "ok" | "error">("idle");
  const [riderCoords, setRiderCoords] = useState<{ lat: number; lng: number; accuracy: number | null } | null>(null);
  const needReason = isReassign && order.status === "picked_up";
  const selectedRider = riders.find((r) => r.id === riderId) ?? null;

  function detectLiveGps() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus("error");
      return;
    }
    setGpsStatus("detecting");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setRiderCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
        });
        setGpsStatus("ok");
      },
      () => setGpsStatus("error"),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 },
    );
  }

  const destCoords = order.checkout?.location
    ? { lat: order.checkout.location.lat, lng: order.checkout.location.lng, address: order.address }
    : { lat: 9.0108, lng: 38.78, address: order.address };
  const riderMarkers = riderCoords
    ? [
        {
          assignmentId: `preview-${riderId || "rider"}`,
          name: selectedRider?.name ?? "Assigned rider",
          status: "assigned",
          lat: riderCoords.lat,
          lng: riderCoords.lng,
          accuracy: riderCoords.accuracy,
          heading: null,
          freshness: "FRESH" as const,
          ageSeconds: 0,
          receivedAt: new Date().toISOString(),
        },
      ]
    : [];

  function handleSubmit() {
    if (!riderId) {
      setLocalError("Choose an eligible active rider.");
      return;
    }
    if (needReason && reason.trim().length < 3) {
      setLocalError("Enter a short reason for reassigning an order already picked up.");
      return;
    }
    setLocalError("");
    onConfirm(riderId, reason.trim(), riderCoords);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    handleSubmit();
  }

  return (
    <ModalDialog
      title={isReassign ? `Reassign rider · ${displayOrderNumber(order)}` : `Assign rider · ${displayOrderNumber(order)}`}
      description={`Delivery address: ${order.address}. Only active riders are selectable.`}
      dirty={riderId !== (order.rider_id ?? "") || reason.trim().length > 0}
      pending={pending}
      onClose={onClose}
      footer={
        <>
          {(localError || error) && (
            <span style={{ color: "#b91c1c", fontSize: 12, fontWeight: 600, marginRight: "auto" }}>
              {localError || error}
            </span>
          )}
          <button type="button" className="gd-secondary" disabled={pending} onClick={onClose}>
            Cancel
          </button>
          <LoadingButton
            type="button"
            pending={pending}
            className="gd-primary"
            onClick={handleSubmit}
          >
            <Bike size={15} aria-hidden="true" />
            {isReassign ? "Reassign rider" : "Assign rider"}
          </LoadingButton>
        </>
      }
    >
      <form id={formId} className="gd-sa-form-stack" onSubmit={submit}>
        {(localError || error) && (
          <InlineNotice tone="danger">{localError || error}</InlineNotice>
        )}
        <div className="gd-sa-rider-picker" role="radiogroup" aria-label="Eligible riders">
          {riders.map((rider) => {
            const load = riderActiveLoad(data.orders, rider.id);
            const selected = riderId === rider.id;
            return (
              <label
                key={rider.id}
                className={`gd-sa-rider-option ${selected ? "is-selected" : ""}`}
              >
                <input
                  type="radio"
                  name="rider"
                  value={rider.id}
                  checked={selected}
                  onChange={() => {
                    setRiderId(rider.id);
                    setLocalError("");
                  }}
                />
                <div>
                  <strong>{rider.name}</strong>
                  <small>
                    {rider.zone ?? "Addis Ababa"} · {load} active {load === 1 ? "order" : "orders"}
                  </small>
                </div>
                <Status value={rider.online ? "online" : "offline"} domain="delivery" />
              </label>
            );
          })}
          {!riders.length && (
            <InlineNotice tone="warning">No active riders are currently available.</InlineNotice>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 12.5, fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 6 }}>
              <MapPin size={14} aria-hidden="true" />
              Delivery route &amp; starting rider GPS
            </span>
            <button
              type="button"
              className="gd-secondary"
              style={{ fontSize: 12, padding: "5px 10px" }}
              onClick={detectLiveGps}
              disabled={gpsStatus === "detecting"}
            >
              <LocateFixed size={13} aria-hidden="true" />
              {gpsStatus === "detecting"
                ? "Detecting…"
                : gpsStatus === "ok"
                  ? "GPS captured"
                  : "Detect live GPS"}
            </button>
          </div>
          {gpsStatus === "error" && (
            <small style={{ color: "#b91c1c" }}>
              Could not read browser GPS. Rider can still share live GPS from their dashboard.
            </small>
          )}
          <div style={{ borderRadius: 12, overflow: "hidden", border: "1px solid var(--gd-line, #e8e0ea)" }}>
            <LiveDeliveryMap
              destination={destCoords}
              riders={riderMarkers}
              height="210px"
              showExpand
              onExpand={() => setMapExpanded(true)}
            />
          </div>
        </div>
        <TrackingMapDialog
          open={mapExpanded}
          onOpenChange={(open) => setMapExpanded(open)}
          title={`Delivery map · ${displayOrderNumber(order)}`}
          subtitle={selectedRider ? `${selectedRider.name} · ${order.address}` : order.address}
          destination={destCoords}
          riders={riderMarkers}
        />
        {(isReassign || order.status === "picked_up") && (
          <FormField
            label="Assignment reason"
            htmlFor={reasonId}
            required={needReason}
            hint={needReason ? "Required when reassigning after pickup." : "Optional audit note."}
          >
            <input
              id={reasonId}
              value={reason}
              placeholder="e.g. Rider bike delay, closer to pickup…"
              onChange={(event) => {
                setReason(event.target.value);
                setLocalError("");
              }}
            />
          </FormField>
        )}
      </form>
    </ModalDialog>
  );
}

/** 3. Add Internal Note Modal. */
export function AddNoteModal({
  orderLabel,
  pending,
  error,
  onClose,
  onConfirm,
}: {
  orderLabel: string;
  pending: boolean;
  error?: string;
  onClose: () => void;
  onConfirm: (text: string) => void;
}) {
  const formId = useId();
  const fieldId = useId();
  const [text, setText] = useState("");
  const [localError, setLocalError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (text.trim().length < 2) {
      setLocalError("Enter at least 2 characters for the note.");
      return;
    }
    setLocalError("");
    onConfirm(text.trim());
  }

  return (
    <ModalDialog
      title={`Add internal note · ${orderLabel}`}
      description="Visible only to internal staff. Customers and business owners never see internal notes."
      dirty={text.trim().length > 0}
      pending={pending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" disabled={pending} onClick={onClose}>
            Cancel
          </button>
          <LoadingButton type="submit" form={formId} pending={pending} className="gd-primary">
            Save note
          </LoadingButton>
        </>
      }
    >
      <form id={formId} className="gd-sa-form-stack" onSubmit={submit}>
        {(localError || error) && (
          <InlineNotice tone="danger">{localError || error}</InlineNotice>
        )}
        <FormField
          label="Note content"
          htmlFor={fieldId}
          required
          charCount={text.length}
          maxLength={500}
        >
          <textarea
            id={fieldId}
            data-autofocus
            maxLength={500}
            value={text}
            placeholder="Record follow-up details, customer call outcome, or ops context…"
            onChange={(event) => {
              setText(event.target.value);
              setLocalError("");
            }}
          />
        </FormField>
      </form>
    </ModalDialog>
  );
}

/** 4. Refund Request Modal (initiates queue request only; approval lives in Finance). */
export function RefundRequestModal({
  order,
  pending,
  error,
  onClose,
  onConfirm,
}: {
  order: Order;
  pending: boolean;
  error?: string;
  onClose: () => void;
  onConfirm: (payload: { amount: number; reason: string; explanation: string; evidence: string }) => void;
}) {
  const formId = useId();
  const amountId = useId();
  const reasonId = useId();
  const detailId = useId();
  const evidenceId = useId();
  const maxAmount = orderGrandTotal(order);
  const [amount, setAmount] = useState(String(order.subtotal));
  const [reason, setReason] = useState("");
  const [explanation, setExplanation] = useState("");
  const [evidenceName, setEvidenceName] = useState("");
  const [localError, setLocalError] = useState("");

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setEvidenceName(file ? `${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)` : "");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric < 1 || numeric > maxAmount) {
      setLocalError(`Enter an amount between 1 and ${formatPrice(maxAmount)}.`);
      return;
    }
    if (!reason) {
      setLocalError("Choose a refund reason.");
      return;
    }
    setLocalError("");
    onConfirm({ amount: Math.round(numeric), reason, explanation: explanation.trim(), evidence: evidenceName });
  }

  return (
    <ModalDialog
      title={`Request refund · ${displayOrderNumber(order)}`}
      description="This opens a demo refund request for Finance review. Order status does not change automatically."
      dirty={Boolean(reason || explanation.trim() || evidenceName || Number(amount) !== order.subtotal)}
      pending={pending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" disabled={pending} onClick={onClose}>
            Cancel
          </button>
          <LoadingButton type="submit" form={formId} pending={pending} className="gd-primary">
            Submit refund request
          </LoadingButton>
        </>
      }
    >
      <form id={formId} className="gd-sa-form-stack" onSubmit={submit}>
        {(localError || error) && (
          <InlineNotice tone="danger">{localError || error}</InlineNotice>
        )}
        <InlineNotice tone="info">
          Approval and payout processing belong to <strong>Finance &amp; Payments</strong>. No money
          is reversed in this demo.
        </InlineNotice>
        <div className="gd-sa-form-grid">
          <FormField
            label="Refund amount (ETB)"
            htmlFor={amountId}
            required
            hint={`Max ${formatPrice(maxAmount)}`}
          >
            <input
              id={amountId}
              type="number"
              min={1}
              max={maxAmount}
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value);
                setLocalError("");
              }}
            />
          </FormField>
          <FormField label="Refund reason" htmlFor={reasonId} required>
            <select
              id={reasonId}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                setLocalError("");
              }}
            >
              <option value="">Select reason…</option>
              {REFUND_REASONS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </FormField>
        </div>
        <FormField
          label="Additional explanation"
          htmlFor={detailId}
          charCount={explanation.length}
          maxLength={300}
        >
          <textarea
            id={detailId}
            maxLength={300}
            value={explanation}
            placeholder="Share details helpful for the Finance reviewer…"
            onChange={(event) => setExplanation(event.target.value)}
          />
        </FormField>
        <FormField
          label="Evidence attachment (optional)"
          htmlFor={evidenceId}
          hint="Demo records filename metadata only; nothing is uploaded externally."
        >
          <input id={evidenceId} type="file" accept="image/jpeg,image/png,application/pdf" onChange={onFileChange} />
        </FormField>
      </form>
    </ModalDialog>
  );
}
