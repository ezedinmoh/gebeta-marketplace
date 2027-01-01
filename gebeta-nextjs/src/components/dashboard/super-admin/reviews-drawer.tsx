"use client";
import { useState } from "react";
import { Link } from "@/lib/navigation";
import { AlertTriangle, CheckCircle2, Flag, MessageSquarePlus, ShieldCheck } from "lucide-react";
import { orderNumberForId } from "@/lib/order-status";
import {
  REPORT_REASONS,
  inferReviewTargetType,
  isReviewVerifiedPurchase,
} from "@/services/dashboard/review-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import type { Review } from "@/services/dashboard/types";
import { useDashboardMutation } from "../hooks";
import { ModalDialog } from "./controls";
import { DetailList, dateLabel } from "./page-utils";
import { DetailDrawer, InlineNotice, LoadingButton, SectionPanel, Status } from "./ui";

export function ReviewDetailDrawer({
  review,
  data,
  onClose,
}: {
  review: Review;
  data: DashboardData;
  onClose: () => void;
}) {
  const mutation = useDashboardMutation();
  const [reply, setReply] = useState(review.officialResponse?.body ?? review.reply ?? "");
  const [note, setNote] = useState("");
  const [modModal, setModModal] = useState<"hide" | "reject" | "remove" | "report" | null>(null);
  const [modReason, setModReason] = useState("");
  const [modError, setModError] = useState("");

  const type = inferReviewTargetType(review);
  const customer = data.accounts.find((a) => a.id === review.customerId);
  const vendor = data.vendors.find((v) => v.id === review.businessId);
  const product = review.productId ? data.products.find((p) => p.id === review.productId) : undefined;
  const rider = review.riderId ? data.riders.find((r) => r.id === review.riderId) : undefined;
  const verified = isReviewVerifiedPurchase(review, data.orders);

  async function saveReply() {
    if (!reply.trim()) return;
    await mutation.mutateAsync({
      resource: "reviews",
      action: "update",
      id: review.id,
      value: "reply",
      message: reply.trim(),
    });
  }

  async function saveNote() {
    if (!note.trim()) return;
    await mutation.mutateAsync({
      resource: "reviews",
      action: "update",
      id: review.id,
      value: "note",
      message: note.trim(),
    });
    setNote("");
  }

  async function submitModeration() {
    if (!modModal) return;
    if (!modReason.trim()) {
      setModError("Provide a reason before confirming.");
      return;
    }
    setModError("");
    await mutation.mutateAsync({
      resource: "reviews",
      action: "update",
      id: review.id,
      value: modModal,
      message: modReason.trim(),
    });
    setModModal(null);
    setModReason("");
  }

  return (
    <>
      <DetailDrawer
        title={`${review.rating}-star ${type} review`}
        eyebrow={`REVIEW · ${review.id}`}
        onClose={onClose}
        footer={
          <>
            {review.status !== "published" && (
              <button
                type="button"
                className="gd-secondary"
                disabled={mutation.isPending}
                onClick={() => void mutation.mutateAsync({ resource: "reviews", action: "update", id: review.id, value: review.status === "pending" ? "approve" : "restore" })}
              >
                <CheckCircle2 size={14} aria-hidden="true" /> {review.status === "pending" ? "Approve" : "Restore"}
              </button>
            )}
            <button type="button" className="gd-secondary" onClick={() => { setModModal("report"); setModReason(REPORT_REASONS[0]); setModError(""); }}>
              <Flag size={14} aria-hidden="true" /> Report
            </button>
            <button type="button" className="gd-sa-danger" onClick={() => { setModModal("hide"); setModReason(""); setModError(""); }}>
              Hide review
            </button>
          </>
        }
      >
        <div className="gd-sa-page-stack">
          <div className="gd-sa-badge-row">
            <Status domain="content" value={review.status} />
            {verified && (
              <span className="gd-sa-cat-chip">
                <ShieldCheck size={13} aria-hidden="true" /> Verified purchase
              </span>
            )}
          </div>

          <SectionPanel title="Customer feedback (original record — immutable)">
            <p><strong>{"★".repeat(review.rating)}{"☆".repeat(Math.max(0, 5 - review.rating))}</strong></p>
            <p>{review.comment || "(Rating submitted without written comment)"}</p>
            {review.dimensions && (
              <div className="gd-sa-cat-chips gd-sa-spacer-xs">
                {Object.entries(review.dimensions).map(([k, v]) => (
                  <span className="gd-sa-cat-chip" key={k}>{k}: {v}/5</span>
                ))}
              </div>
            )}
          </SectionPanel>

          <DetailList
            items={[
              ["Review target", type.toUpperCase()],
              ["Customer", customer ? customer.name : review.customerId],
              ["Order", review.orderId ? orderNumberForId(review.orderId, data.orders) : "Independent platform review"],
              ["Business", vendor ? vendor.name : (review.businessId || "—")],
              ["Product", product ? product.name : "—"],
              ["Rider", rider ? rider.name : "—"],
              ["App / Platform", review.appVersion ? `${review.platform ?? "app"} · v${review.appVersion}` : "—"],
              ["Submitted", dateLabel(review.date)],
            ]}
          />

          <div className="gd-sa-quick-actions">
            {review.orderId && <Link className="gd-secondary" to="/dashboard/orders/$id" params={{ id: review.orderId }}>Open order</Link>}
            {vendor && <Link className="gd-secondary" to="/dashboard/businesses/$id" params={{ id: vendor.id }}>Open business</Link>}
            {product && <Link className="gd-secondary" to="/dashboard/products/$id" params={{ id: product.id }}>Open product</Link>}
            <button
              type="button"
              className="gd-secondary"
              disabled={mutation.isPending}
              onClick={() => void mutation.mutateAsync({ resource: "reviews", action: "update", id: review.id, value: "escalate" })}
            >
              <AlertTriangle size={13} aria-hidden="true" /> Escalate to Support
            </button>
          </div>

          <SectionPanel title="Official Gebeta response">
            <div className="gd-sa-form-stack">
              <textarea rows={3} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write an official Gebeta response..." />
              <LoadingButton className="gd-primary" pending={mutation.isPending} onClick={() => void saveReply()}>
                Save official response
              </LoadingButton>
            </div>
          </SectionPanel>

          <SectionPanel title="Internal admin notes (private)">
            <div className="gd-sa-inline-form">
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Internal team note..." />
              <button type="button" className="gd-secondary" disabled={!note.trim() || mutation.isPending} onClick={() => void saveNote()}>
                <MessageSquarePlus size={14} aria-hidden="true" /> Add
              </button>
            </div>
            {(review.adminNotes ?? []).map((n) => (
              <div className="gd-sa-event-item gd-sa-spacer-xs" key={n.id}>
                <p>{n.text}</p>
                <small>{n.author} · {dateLabel(n.createdAt)}</small>
              </div>
            ))}
          </SectionPanel>

          <SectionPanel title="Moderation & report history">
            <div className="gd-sa-badge-row gd-sa-spacer-xs">
              {review.status === "pending" && (
                <button type="button" className="gd-sa-danger" onClick={() => { setModModal("reject"); setModReason(""); setModError(""); }}>Reject</button>
              )}
              <button type="button" className="gd-sa-danger" onClick={() => { setModModal("remove"); setModReason(""); setModError(""); }}>Remove</button>
            </div>
            {(review.reports ?? []).map((rep) => (
              <div className="gd-sa-event-item gd-sa-spacer-xs" key={rep.id}>
                <strong>Report: {rep.reason}</strong>
                <small>{dateLabel(rep.timestamp)}</small>
              </div>
            ))}
            {(review.moderationHistory ?? []).map((h) => (
              <div className="gd-sa-event-item gd-sa-spacer-xs" key={h.id}>
                <strong>{h.action} ({h.previousStatus} → {h.newStatus})</strong>
                {h.reason && <p>Reason: {h.reason}</p>}
                <small>{h.actor} · {dateLabel(h.timestamp)}</small>
              </div>
            ))}
            {!(review.moderationHistory?.length) && !(review.reports?.length) && (
              <p className="gd-sa-kpi-note gd-sa-spacer-xs">No reports or moderation decisions recorded yet.</p>
            )}
          </SectionPanel>

          <InlineNotice tone="info">
            Review integrity: moderators cannot alter a customer&apos;s rating or original written comment. Hidden/rejected records remain preserved for audit.
          </InlineNotice>
        </div>
      </DetailDrawer>

      {modModal && (
        <ModalDialog
          title={
            modModal === "report"
              ? "Report review"
              : modModal === "hide"
                ? "Hide review from public display"
                : modModal === "reject"
                  ? "Reject pending review"
                  : "Remove review from public view"
          }
          description="A reason is required and permanently logged in moderation history."
          pending={mutation.isPending}
          onClose={() => setModModal(null)}
          footer={
            <>
              <button type="button" className="gd-secondary" onClick={() => setModModal(null)}>Cancel</button>
              <LoadingButton className="gd-sa-danger" pending={mutation.isPending} onClick={() => void submitModeration()}>
                Confirm
              </LoadingButton>
            </>
          }
        >
          <div className="gd-sa-form-stack">
            {modError && <InlineNotice tone="danger">{modError}</InlineNotice>}
            {modModal === "report" ? (
              <label>Reason
                <select value={modReason} onChange={(e) => setModReason(e.target.value)}>
                  {REPORT_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </label>
            ) : (
              <label>Moderation reason *
                <textarea value={modReason} onChange={(e) => setModReason(e.target.value)} placeholder="Explain why this action is being taken..." />
              </label>
            )}
          </div>
        </ModalDialog>
      )}
    </>
  );
}
