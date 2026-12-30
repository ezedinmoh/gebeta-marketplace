import { useId, useState, type ChangeEvent, type FormEvent } from "react";
import { AlertTriangle, Bike } from "lucide-react";
import { orderNumber } from "@/lib/order-status";
import {
  DELIVERY_CANCEL_REASONS,
  DELIVERY_ISSUE_CATEGORIES,
  MAX_RIDER_WORKLOAD,
  evaluateRiderEligibility,
  isEligibleForDelivery,
  resolveDeliveryStatus,
} from "@/services/dashboard/delivery-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import type { Order } from "@/services/types";
import { ModalDialog } from "./controls";
import { FormField, InlineNotice, LoadingButton, Status } from "./ui";
export { AddDeliveryNoteModal, DeliveryActionConfirmModal } from "./delivery-confirm-dialogs";

/** 1. Assign Rider Modal (enforces offline, workload cap, zone match & duplicate rules). */
export function DeliveryAssignModal({
  order: initialOrder,
  data,
  pending,
  error,
  onClose,
  onConfirm,
}: {
  order: Order | null;
  data: DashboardData;
  pending: boolean;
  error?: string;
  onClose: () => void;
  onConfirm: (orderId: string, riderId: string) => void;
}) {
  const formId = useId();
  const orderSelectId = useId();
  const unassignedOrders = data.orders.filter(
    (item) => resolveDeliveryStatus(item) === "unassigned" && isEligibleForDelivery(item),
  );
  const [selectedOrderId, setSelectedOrderId] = useState(
    initialOrder?.id ?? unassignedOrders[0]?.id ?? "",
  );
  const activeOrder = data.orders.find((item) => item.id === selectedOrderId) ?? initialOrder;
  const [riderId, setRiderId] = useState("");
  const [localError, setLocalError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeOrder) {
      setLocalError("Choose an eligible order.");
      return;
    }
    if (!riderId) {
      setLocalError("Select an eligible rider.");
      return;
    }
    setLocalError("");
    onConfirm(activeOrder.id, riderId);
  }

  return (
    <ModalDialog
      title={activeOrder ? `Assign rider · ${orderNumber(activeOrder.id)}` : "Assign rider"}
      description="Only online, active riders matching the delivery zone and below the workload cap can be selected."
      dirty={Boolean(riderId)}
      pending={pending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" disabled={pending} onClick={onClose}>
            Cancel
          </button>
          <LoadingButton type="submit" form={formId} pending={pending} className="gd-primary">
            <Bike size={15} aria-hidden="true" />
            Assign rider
          </LoadingButton>
        </>
      }
    >
      <form id={formId} className="gd-sa-form-stack" onSubmit={submit}>
        {(localError || error) && <InlineNotice tone="danger">{localError || error}</InlineNotice>}
        {!initialOrder && (
          <FormField label="Order" htmlFor={orderSelectId} required>
            <select
              id={orderSelectId}
              value={selectedOrderId}
              onChange={(event) => {
                setSelectedOrderId(event.target.value);
                setRiderId("");
              }}
            >
              {unassignedOrders.map((item) => (
                <option key={item.id} value={item.id}>
                  {orderNumber(item.id)} · {item.zone}
                </option>
              ))}
            </select>
          </FormField>
        )}
        {activeOrder && (
          <InlineNotice tone="info">
            Pickup: <strong>{data.vendors.find((v) => v.id === activeOrder.shop_id)?.name ?? activeOrder.shop_id}</strong>{" "}
            → Drop-off: <strong>{activeOrder.zone}</strong>
          </InlineNotice>
        )}
        {activeOrder ? (
          <div className="gd-sa-rider-picker" role="radiogroup" aria-label="Eligible riders">
            {data.riders.map((rider) => {
              const check = evaluateRiderEligibility(rider, activeOrder, data.orders);
              const selected = riderId === rider.id;
              return (
                <label
                  key={rider.id}
                  className={`gd-sa-rider-option ${selected ? "is-selected" : ""} ${!check.eligible ? "is-disabled" : ""}`}
                >
                  <input
                    type="radio"
                    name="delivery-rider"
                    disabled={!check.eligible}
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
                      {rider.zone ?? "Unassigned"} · Load {check.load}/{MAX_RIDER_WORKLOAD}
                      {check.reason ? ` · ${check.reason}` : ""}
                    </small>
                  </div>
                  <Status value={rider.online ? "online" : "offline"} domain="delivery" />
                </label>
              );
            })}
          </div>
        ) : (
          <InlineNotice tone="warning">No unassigned eligible orders are waiting right now.</InlineNotice>
        )}
      </form>
    </ModalDialog>
  );
}

/** 2. Reassign Rider Modal (preserves assignment history). */
export function ReassignRiderModal({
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
  onConfirm: (riderId: string, reason: string) => void;
}) {
  const formId = useId();
  const reasonId = useId();
  const currentRider = data.riders.find((r) => r.id === order.rider_id);
  const [riderId, setRiderId] = useState("");
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!riderId) {
      setLocalError("Choose an eligible replacement rider.");
      return;
    }
    if (reason.trim().length < 3) {
      setLocalError("Enter a reason for reassignment.");
      return;
    }
    setLocalError("");
    onConfirm(riderId, reason.trim());
  }

  return (
    <ModalDialog
      title={`Reassign rider · ${orderNumber(order.id)}`}
      description="Previous rider assignment is preserved in the delivery history."
      dirty={Boolean(riderId || reason.trim())}
      pending={pending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" disabled={pending} onClick={onClose}>
            Cancel
          </button>
          <LoadingButton type="submit" form={formId} pending={pending} className="gd-primary">
            Confirm reassignment
          </LoadingButton>
        </>
      }
    >
      <form id={formId} className="gd-sa-form-stack" onSubmit={submit}>
        {(localError || error) && <InlineNotice tone="danger">{localError || error}</InlineNotice>}
        <InlineNotice tone="info">
          Current rider: <strong>{currentRider?.name ?? "Unassigned"}</strong> → Zone:{" "}
          <strong>{order.zone}</strong>
        </InlineNotice>
        <div className="gd-sa-rider-picker" role="radiogroup" aria-label="Replacement riders">
          {data.riders.map((rider) => {
            const check = evaluateRiderEligibility(rider, order, data.orders);
            const selected = riderId === rider.id;
            return (
              <label
                key={rider.id}
                className={`gd-sa-rider-option ${selected ? "is-selected" : ""} ${!check.eligible ? "is-disabled" : ""}`}
              >
                <input
                  type="radio"
                  name="replacement-rider"
                  disabled={!check.eligible}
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
                    {rider.zone ?? "Unassigned"} · Load {check.load}/{MAX_RIDER_WORKLOAD}
                    {check.reason ? ` · ${check.reason}` : ""}
                  </small>
                </div>
                <Status value={rider.online ? "online" : "offline"} domain="delivery" />
              </label>
            );
          })}
        </div>
        <FormField
          label="Reassignment reason"
          htmlFor={reasonId}
          required
          charCount={reason.length}
          maxLength={240}
        >
          <input
            id={reasonId}
            maxLength={240}
            value={reason}
            placeholder="e.g. Rider unavailable, bike breakdown, closer rider…"
            onChange={(event) => {
              setReason(event.target.value);
              setLocalError("");
            }}
          />
        </FormField>
      </form>
    </ModalDialog>
  );
}

/** 3. Report Delivery Issue Modal (optionally marks failed attempt without cancelling order). */
export function ReportDeliveryIssueModal({
  order,
  riderName,
  pending,
  error,
  onClose,
  onConfirm,
}: {
  order: Order;
  riderName: string;
  pending: boolean;
  error?: string;
  onClose: () => void;
  onConfirm: (payload: {
    category: string;
    description: string;
    evidence: string;
    markFailed: boolean;
  }) => void;
}) {
  const formId = useId();
  const catId = useId();
  const descId = useId();
  const fileId = useId();
  const failId = useId();
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [evidence, setEvidence] = useState("");
  const [markFailed, setMarkFailed] = useState(false);
  const [localError, setLocalError] = useState("");

  function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setEvidence(file ? `${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)` : "");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!category) {
      setLocalError("Choose an issue category.");
      return;
    }
    if (description.trim().length < 4) {
      setLocalError("Describe the issue (at least 4 characters).");
      return;
    }
    setLocalError("");
    onConfirm({ category, description: description.trim(), evidence, markFailed });
  }

  return (
    <ModalDialog
      title={`Report issue · ${orderNumber(order.id)}`}
      description={`Assigned rider: ${riderName}. Failed delivery attempts do not automatically cancel the order.`}
      dirty={Boolean(category || description.trim() || evidence || markFailed)}
      pending={pending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" disabled={pending} onClick={onClose}>
            Cancel
          </button>
          <LoadingButton type="submit" form={formId} pending={pending} className="gd-primary">
            <AlertTriangle size={15} aria-hidden="true" />
            Submit issue
          </LoadingButton>
        </>
      }
    >
      <form id={formId} className="gd-sa-form-stack" onSubmit={submit}>
        {(localError || error) && <InlineNotice tone="danger">{localError || error}</InlineNotice>}
        <FormField label="Issue category" htmlFor={catId} required>
          <select
            id={catId}
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setLocalError("");
            }}
          >
            <option value="">Select category…</option>
            {DELIVERY_ISSUE_CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </FormField>
        <FormField
          label="Issue description"
          htmlFor={descId}
          required
          charCount={description.length}
          maxLength={320}
        >
          <textarea
            id={descId}
            maxLength={320}
            value={description}
            placeholder="Record what happened and next step…"
            onChange={(event) => {
              setDescription(event.target.value);
              setLocalError("");
            }}
          />
        </FormField>
        <FormField
          label="Evidence attachment (optional)"
          htmlFor={fileId}
          hint="Demo records filename metadata only."
        >
          <input id={fileId} type="file" accept="image/jpeg,image/png,application/pdf" onChange={onFile} />
        </FormField>
        {!["delivered", "cancelled"].includes(resolveDeliveryStatus(order)) && (
          <label className="gd-sa-check-label" htmlFor={failId}>
            <input
              id={failId}
              type="checkbox"
              checked={markFailed}
              onChange={(event) => setMarkFailed(event.target.checked)}
            />
            <span>Mark as failed delivery attempt (keeps order open for retry)</span>
          </label>
        )}
      </form>
    </ModalDialog>
  );
}

/** 4. Cancel Delivery Modal (synchronizes with order cancellation). */
export function CancelDeliveryModal({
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
  onConfirm: (reason: string, explanation: string) => void;
}) {
  const formId = useId();
  const reasonId = useId();
  const noteId = useId();
  const [reason, setReason] = useState("");
  const [explanation, setExplanation] = useState("");
  const [localError, setLocalError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reason) {
      setLocalError("Choose a cancellation reason.");
      return;
    }
    setLocalError("");
    onConfirm(reason, explanation.trim());
  }

  return (
    <ModalDialog
      title={`Cancel delivery · ${orderNumber(order.id)}`}
      description="This cancels both the delivery and the linked order in the local demo workspace."
      dirty={Boolean(reason || explanation.trim())}
      pending={pending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" disabled={pending} onClick={onClose}>
            Go back
          </button>
          <LoadingButton type="submit" form={formId} pending={pending} className="gd-sa-danger">
            Confirm cancellation
          </LoadingButton>
        </>
      }
    >
      <form id={formId} className="gd-sa-form-stack" onSubmit={submit}>
        {(localError || error) && <InlineNotice tone="danger">{localError || error}</InlineNotice>}
        <InlineNotice tone="warning">
          Synchronization: cancelling this delivery also transitions the order to{" "}
          <strong>cancelled</strong> and logs an audit entry.
        </InlineNotice>
        <FormField label="Cancellation reason" htmlFor={reasonId} required>
          <select
            id={reasonId}
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              setLocalError("");
            }}
          >
            <option value="">Select reason…</option>
            {DELIVERY_CANCEL_REASONS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </FormField>
        <FormField
          label="Additional explanation"
          htmlFor={noteId}
          charCount={explanation.length}
          maxLength={240}
        >
          <textarea
            id={noteId}
            maxLength={240}
            value={explanation}
            placeholder="Optional context for operations…"
            onChange={(event) => setExplanation(event.target.value)}
          />
        </FormField>
      </form>
    </ModalDialog>
  );
}
