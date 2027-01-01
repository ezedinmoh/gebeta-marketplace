import { useId, useState, type FormEvent } from "react";
import { displayOrderNumber } from "@/lib/order-status";
import { resolveDeliveryStatus } from "@/services/dashboard/delivery-rules";
import type { Order } from "@/services/types";
import { ModalDialog } from "./controls";
import { FormField, InlineNotice, LoadingButton, Status } from "./ui";

/** 5. Add Delivery Note Modal. */
export function AddDeliveryNoteModal({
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
      setLocalError("Enter at least 2 characters.");
      return;
    }
    setLocalError("");
    onConfirm(text.trim());
  }

  return (
    <ModalDialog
      title={`Add delivery note · ${orderLabel}`}
      description="Automatically records your name and timestamp."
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
        {(localError || error) && <InlineNotice tone="danger">{localError || error}</InlineNotice>}
        <FormField label="Internal note" htmlFor={fieldId} required charCount={text.length} maxLength={400}>
          <textarea
            id={fieldId}
            data-autofocus
            maxLength={400}
            value={text}
            placeholder="Dispatch instructions, gate details, rider update…"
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

/** 6. Reusable Delivery Action Confirmation Modal. */
export function DeliveryActionConfirmModal({
  title,
  description,
  order,
  riderName,
  confirmLabel,
  destructive = false,
  pending,
  error,
  onClose,
  onConfirm,
}: {
  title: string;
  description: string;
  order: Order;
  riderName: string;
  confirmLabel: string;
  destructive?: boolean;
  pending: boolean;
  error?: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ModalDialog
      title={title}
      description={description}
      pending={pending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" disabled={pending} onClick={onClose}>
            Go back
          </button>
          <LoadingButton
            type="button"
            pending={pending}
            className={destructive ? "gd-sa-danger" : "gd-primary"}
            onClick={onConfirm}
          >
            {confirmLabel}
          </LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-stack">
        {error && <InlineNotice tone="danger">{error}</InlineNotice>}
        <div className="gd-sa-detail-list">
          <div><span>Order</span><strong>{displayOrderNumber(order)}</strong></div>
          <div><span>Rider</span><strong>{riderName}</strong></div>
          <div><span>Current delivery status</span><Status value={resolveDeliveryStatus(order)} domain="delivery" /></div>
        </div>
      </div>
    </ModalDialog>
  );
}
