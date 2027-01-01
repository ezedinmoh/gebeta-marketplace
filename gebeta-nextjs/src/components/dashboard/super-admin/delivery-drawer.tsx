"use client";
import { Link } from "@/lib/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Bike,
  CheckCircle2,
  MapPinned,
  MessageSquarePlus,
  Phone,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { formatOrderDate, displayOrderNumber } from "@/lib/order-status";
import {
  deliveryId,
  deliveryNotificationPreview,
  isEligibleForDelivery,
  resolveDeliveryStatus,
  riderWorkload,
} from "@/services/dashboard/delivery-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import type { DeliveryLifecycleStatus, Order } from "@/services/types";
import { DetailList, initials } from "./page-utils";
import { DetailDrawer, InlineNotice, RelativeTime, SectionPanel, Status } from "./ui";

const TIMELINE_STEPS: Array<{ key: DeliveryLifecycleStatus; label: string; desc: string }> = [
  { key: "unassigned", label: "Waiting for rider", desc: "Order ready for delivery dispatch." },
  { key: "assigned", label: "Rider assigned", desc: "Delivery allocated to a rider." },
  { key: "picked_up", label: "Picked up", desc: "Rider collected the order." },
  { key: "in_transit", label: "In transit", desc: "Rider travelling to destination." },
  { key: "delivered", label: "Delivered", desc: "Successful delivery confirmation." },
];

const STEP_RANK: Record<DeliveryLifecycleStatus, number> = {
  unassigned: 0,
  assigned: 1,
  picked_up: 2,
  in_transit: 3,
  delivered: 4,
  failed: 2,
  cancelled: -1,
};

export function DeliveryDetailDrawer({
  order,
  data,
  onClose,
  onAssign,
  onReassign,
  onReportIssue,
  onCancel,
  onAddNote,
  onRetry,
  onResolveIssue,
  onAdvanceStatus,
}: {
  order: Order;
  data: DashboardData;
  onClose: () => void;
  onAssign: () => void;
  onReassign: () => void;
  onReportIssue: () => void;
  onCancel: () => void;
  onAddNote: () => void;
  onRetry: () => void;
  onResolveIssue: (issueId: string) => void;
  onAdvanceStatus: (next: "picked_up" | "in_transit" | "delivered") => void;
}) {
  const vendor = data.vendors.find((v) => v.id === order.shop_id);
  const customer = data.accounts.find((a) => a.id === order.customer_id);
  const rider = data.riders.find((r) => r.id === order.rider_id);
  const status = resolveDeliveryStatus(order);
  const rank = STEP_RANK[status];
  const canMutate = status !== "delivered" && status !== "cancelled";
  const nextStep: "picked_up" | "in_transit" | "delivered" | null =
    status === "assigned"
      ? "picked_up"
      : status === "picked_up"
        ? "in_transit"
        : status === "in_transit"
          ? "delivered"
          : null;
  const issues = order.deliveryIssues ?? [];
  const notes = order.deliveryNotes ?? [];
  const history = order.assignmentHistory ?? [];
  const preview = deliveryNotificationPreview(
    order.id,
    status === "unassigned" ? "assigned" : status === "assigned" ? "assigned" : status,
  );

  return (
    <DetailDrawer
      title={deliveryId(order.id)}
      eyebrow={`DELIVERY · ${displayOrderNumber(order)}`}
      onClose={onClose}
      footer={
        <>
          <Link className="gd-secondary" to="/dashboard/delivery/map">
            <MapPinned size={15} aria-hidden="true" />
            View map
          </Link>
          <Link className="gd-primary" to="/dashboard/orders/$id" params={{ id: order.id }}>
            Open order
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </>
      }
    >
      <div className="gd-sa-page-stack">
        {/* A. Delivery summary */}
        <SectionPanel title="Delivery summary">
          <div className="gd-sa-badge-row">
            <Status value={status} domain="delivery" />
            <Status value={order.rider_id ? "assigned" : "unassigned"} domain="delivery" />
            <Status value={order.status} domain="order" />
          </div>
          <div className="gd-sa-spacer-sm">
            <DetailList
              items={[
                ["Delivery ID", deliveryId(order.id)],
                ["Order number", displayOrderNumber(order)],
                ["Created", formatOrderDate(order.created_at)],
                ["Picked up", order.status_times?.picked_up ? formatOrderDate(order.status_times.picked_up) : "—"],
                ["ETA", `${order.delivery_minutes} min estimate`],
                ["Delivered at", order.status_times?.delivered ? formatOrderDate(order.status_times.delivered) : "—"],
              ]}
            />
          </div>
        </SectionPanel>

        {/* B. Customer and destination */}
        <SectionPanel title="Customer & destination">
          <DetailList
            items={[
              ["Customer", order.checkout?.name ?? customer?.name ?? "Guest customer"],
              ["Phone", order.checkout?.phone ?? customer?.phone ?? "Not provided"],
              ["Address", order.address],
              ["Zone", order.zone],
              ["Instructions", order.checkout?.location?.address || "No extra instructions"],
            ]}
          />
        </SectionPanel>

        {/* C. Pickup information */}
        <SectionPanel title="Pickup information">
          <DetailList
            items={[
              ["Business", vendor?.name ?? order.shop_id],
              ["Pickup address", vendor?.location ?? order.zone],
              ["Hours", vendor?.hours ?? "—"],
              ["Order prep status", <Status key="os" value={order.status} domain="order" />],
              ["Ready time", order.status_times?.ready ? formatOrderDate(order.status_times.ready) : "—"],
            ]}
          />
        </SectionPanel>

        {/* D. Rider information */}
        <SectionPanel
          title="Rider information"
          action={
            <Link className="gd-text-btn" to="/dashboard/riders">
              Riders <ArrowRight size={13} aria-hidden="true" />
            </Link>
          }
        >
          {rider ? (
            <>
              <div className="gd-sa-profile-summary">
                <span className="gd-avatar">{initials(rider.name)}</span>
                <div>
                  <strong>{rider.name}</strong>
                  <small>{rider.email}</small>
                </div>
                <Status value={rider.online ? "online" : "offline"} domain="delivery" />
              </div>
              <div className="gd-sa-spacer-sm">
                <DetailList
                  items={[
                    ["Zone", rider.zone ?? "Unassigned"],
                    ["Current workload", `${riderWorkload(data.orders, rider.id)} active`],
                    ["Assigned at", order.status_times?.assigned ? formatOrderDate(order.status_times.assigned) : "—"],
                  ]}
                />
              </div>
              <div className="gd-sa-card-actions">
                <a className="gd-secondary" href={`mailto:${rider.email}`}>
                  <Phone size={14} aria-hidden="true" />
                  Contact rider
                </a>
                {canMutate && (
                  <button type="button" className="gd-secondary" onClick={onReassign}>
                    <Bike size={14} aria-hidden="true" />
                    Reassign
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="gd-sa-form-stack">
              <p className="gd-sa-kpi-note">No rider assigned to this delivery yet.</p>
              {canMutate && isEligibleForDelivery(order) && (
                <button type="button" className="gd-primary" onClick={onAssign}>
                  <Bike size={14} aria-hidden="true" />
                  Assign rider
                </button>
              )}
            </div>
          )}
        </SectionPanel>

        {/* E. Delivery progress timeline */}
        <SectionPanel title="Delivery progress">
          <div className="gd-sa-timeline">
            {TIMELINE_STEPS.map((step, index) => {
              const reached = rank >= 0 && index <= rank;
              return (
                <div className={`gd-sa-timeline-item ${reached ? "is-reached" : ""}`} key={step.key}>
                  <span className="gd-sa-timeline-dot">
                    {reached ? <CheckCircle2 size={11} aria-hidden="true" /> : null}
                  </span>
                  <div>
                    <strong>{step.label}</strong>
                    <small>{reached ? "Completed" : "Upcoming"}</small>
                    <p>{step.desc}</p>
                  </div>
                </div>
              );
            })}
            {status === "failed" && (
              <div className="gd-sa-timeline-item is-cancelled">
                <span className="gd-sa-timeline-dot">
                  <AlertTriangle size={11} aria-hidden="true" />
                </span>
                <div>
                  <strong>Failed delivery attempt</strong>
                  <p>{order.deliveryFailedReason ?? order.issue ?? "Issue recorded — ready for retry."}</p>
                </div>
              </div>
            )}
          </div>
          {history.length > 0 && (
            <div className="gd-sa-spacer-sm">
              <h3 className="gd-sa-subheading">Assignment history</h3>
              <div className="gd-sa-event-list">
                {history.toReversed().map((entry) => (
                  <div className="gd-sa-event-item" key={entry.id}>
                    <strong>
                      {entry.previousRiderName
                        ? `${entry.previousRiderName} → ${entry.riderName}`
                        : `Assigned to ${entry.riderName}`}
                    </strong>
                    {entry.reason && <p>{entry.reason}</p>}
                    <small>
                      {entry.assignedBy} · <RelativeTime date={entry.timestamp} />
                    </small>
                  </div>
                ))}
              </div>
            </div>
          )}
        </SectionPanel>

        {/* F. Delivery issues */}
        <SectionPanel
          title="Delivery issues"
          action={
            <button type="button" className="gd-text-btn" onClick={onReportIssue}>
              <AlertTriangle size={13} aria-hidden="true" />
              Report issue
            </button>
          }
        >
          {issues.length > 0 ? (
            <div className="gd-sa-notes-list">
              {issues.map((issue) => (
                <article className="gd-sa-note-preview" key={issue.id}>
                  <div className="gd-sa-badge-row">
                    <strong>{issue.category}</strong>
                    <Status value={issue.status} domain="dispute" />
                  </div>
                  <p>{issue.description}</p>
                  <small>
                    {issue.reportedBy} · <RelativeTime date={issue.timestamp} />
                    {issue.evidence ? ` · Evidence: ${issue.evidence}` : ""}
                  </small>
                  {issue.status === "open" && (
                    <div className="gd-sa-spacer-sm">
                      <button
                        type="button"
                        className="gd-secondary"
                        onClick={() => onResolveIssue(issue.id)}
                      >
                        Mark resolved
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : order.issue ? (
            <InlineNotice tone="warning">{order.issue}</InlineNotice>
          ) : (
            <p className="gd-sa-kpi-note">No delivery issues reported.</p>
          )}
        </SectionPanel>

        {/* Internal delivery notes */}
        <SectionPanel
          title="Internal delivery notes"
          action={
            <button type="button" className="gd-text-btn" onClick={onAddNote}>
              <MessageSquarePlus size={13} aria-hidden="true" />
              Add note
            </button>
          }
        >
          {notes.length > 0 ? (
            <div className="gd-sa-notes-list">
              {notes.map((note) => (
                <article className="gd-sa-note-preview" key={note.id}>
                  <p>{note.text}</p>
                  <small>
                    {note.author} · <RelativeTime date={note.createdAt} />
                  </small>
                </article>
              ))}
            </div>
          ) : (
            <p className="gd-sa-kpi-note">No internal notes recorded yet.</p>
          )}
        </SectionPanel>

        <InlineNotice tone="info" title={`Notification preview · ${preview.recipient}`}>
          {preview.summary}
        </InlineNotice>

        {/* G. Administrative actions */}
        <div className="gd-sa-drawer-actions">
          {status === "failed" && (
            <button type="button" className="gd-primary gd-full" onClick={onRetry}>
              <RotateCcw size={15} aria-hidden="true" />
              Retry delivery (return to queue)
            </button>
          )}
          {canMutate && nextStep && rider && (
            <button
              type="button"
              className="gd-primary gd-full"
              onClick={() => onAdvanceStatus(nextStep)}
            >
              <CheckCircle2 size={15} aria-hidden="true" />
              {nextStep === "picked_up"
                ? "Confirm picked up"
                : nextStep === "in_transit"
                  ? "Start transit"
                  : "Confirm delivery"}
            </button>
          )}
          {canMutate && (
            <button
              type="button"
              className="gd-secondary gd-full gd-sa-text-danger"
              onClick={onCancel}
            >
              <XCircle size={15} aria-hidden="true" />
              Cancel delivery
            </button>
          )}
        </div>
      </div>
    </DetailDrawer>
  );
}
