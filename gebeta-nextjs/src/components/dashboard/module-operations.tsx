"use client";
import { useState } from "react";
import { Link } from "@/lib/navigation";
import { Bell, ChevronRight, Mail, ShieldCheck } from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import { can } from "@/services/dashboard/policy";
import { Badge, DemoBadge, Empty, Panel } from "./shared";
import { useDashboardMutation } from "./hooks";
import type { ResourceViewProps } from "./module-props";

export function FinanceResource({
  data,
  role,
  resource,
  tab,
  match,
  onTabChange,
}: ResourceViewProps & {
  resource: "finance" | "earnings";
  tab: string;
  onTabChange: (tab: string) => void;
}) {
  const mutation = useDashboardMutation();
  const [visibleCount, setVisibleCount] = useState(20);
  const tabs =
    resource === "earnings" ? ["earnings"] : ["payments", "receipts", "refunds", "settlements"];
  const title =
    resource === "earnings"
      ? "Personal earnings"
      : tab === "receipts"
        ? "Receipt review queue"
        : tab === "refunds"
          ? "Refund requests"
          : tab === "settlements"
            ? "Business settlements"
            : "Payments";
  const payments = data.payments.filter(
    (payment) =>
      (tab !== "receipts" || payment.status === "PENDING_VERIFICATION") &&
      match(payment.id, payment.method),
  );
  const hasRecords =
    resource === "earnings"
      ? data.riderEarnings.length > 0
      : tab === "refunds"
        ? data.refunds.length > 0
        : tab === "settlements"
          ? data.settlements.length > 0
          : payments.length > 0;

  return (
    <>
      <div className="gd-module-tabs">
        {tabs.map((item) => (
          <button
            key={item}
            className={tab === item ? "active" : ""}
            aria-pressed={tab === item}
            onClick={() => onTabChange(item)}
          >
            {item}
          </button>
        ))}
      </div>
      <Panel title={title}>
        {resource === "earnings" &&
          data.riderEarnings
            .filter((earning) => match(earning.id, earning.orderId))
            .map((earning) => (
              <div className="gd-record-row" key={earning.id}>
                <div>
                  <strong>Delivery earning</strong>
                  <small>
                    {new Date(earning.date).toLocaleDateString()} · {earning.orderId}
                  </small>
                </div>
                <b>{formatPrice(earning.amount)}</b>
                {earning.demo && <DemoBadge />}
              </div>
            ))}
        {resource === "finance" &&
          tab === "refunds" &&
          data.refunds.map((refund) => (
            <div className="gd-record-row" key={refund.id}>
              <div>
                <strong>{refund.reason}</strong>
                <small>{refund.orderId}</small>
              </div>
              <b>{formatPrice(refund.amount)}</b>
              <Badge status={refund.status} />
              {can(role, "update", "finance") && refund.status === "requested" && (
                <button
                  className="gd-secondary"
                  onClick={() =>
                    mutation.mutate({ resource: "finance", action: "update", id: refund.id })
                  }
                >
                  Approve request
                </button>
              )}
            </div>
          ))}
        {resource === "finance" &&
          tab === "settlements" &&
          data.settlements.map((settlement) => (
            <div className="gd-record-row" key={settlement.id}>
              <div>
                <strong>
                  {data.vendors.find((vendor) => vendor.id === settlement.shopId)?.name}
                </strong>
                <small>
                  {new Date(settlement.date).toLocaleDateString()}{" "}
                  {settlement.demo && "· Demo data"}
                </small>
              </div>
              <b>{formatPrice(settlement.amount)}</b>
              <Badge status={settlement.status} />
              {can(role, "update", "finance") && settlement.status === "pending" && (
                <button
                  className="gd-secondary"
                  onClick={() =>
                    mutation.mutate({ resource: "finance", action: "update", id: settlement.id })
                  }
                >
                  Mark settled
                </button>
              )}
            </div>
          ))}
        {resource === "finance" &&
          tab !== "refunds" &&
          tab !== "settlements" &&
          payments.slice(0, visibleCount).map((payment) => (
            <div className="gd-record-row" key={payment.id}>
              <Link to="/dashboard/orders/$id" params={{ id: payment.orderId }}>
                <strong>
                  {data.vendors.find((vendor) => vendor.id === payment.shopId)?.name ?? "Business"}
                </strong>
                <small>
                  {payment.method} · {new Date(payment.date).toLocaleDateString()}{" "}
                  {payment.demo && "· Demo data"}
                </small>
              </Link>
              <b>{formatPrice(payment.amount)}</b>
              <Badge status={payment.status} />
              {tab === "receipts" && can(role, "review", "finance") && (
                <button
                  className="gd-secondary"
                  onClick={() =>
                    mutation.mutate({
                      resource: "finance",
                      action: "review",
                      id: payment.orderId,
                      value: "approve",
                    })
                  }
                >
                  Approve
                </button>
              )}
            </div>
          ))}
        {!hasRecords && <Empty text="No records match this view." />}
        {resource === "finance" &&
          tab !== "refunds" &&
          tab !== "settlements" &&
          payments.length > visibleCount && (
            <div className="gd-list-footer">
              <span>
                Showing {Math.min(visibleCount, payments.length)} of {payments.length}
              </span>
              <button
                className="gd-secondary"
                onClick={() => setVisibleCount((count) => count + 20)}
              >
                Load more
              </button>
            </div>
          )}
        <p className="gd-muted">
          Browser records only. No real payment, refund or settlement is sent to a provider.
        </p>
      </Panel>
    </>
  );
}

export function PromotionsResource({ data, role, match }: ResourceViewProps) {
  const mutation = useDashboardMutation();
  const promotions = data.promotions.filter((promotion) => match(promotion.id));
  if (!promotions.length) return <Empty text="No promotions match this search." />;

  return (
    <div className="gd-business-grid">
      {promotions.map((promotion) => (
        <Panel
          title={promotion.id.toUpperCase()}
          key={promotion.id}
          action={<Badge status={promotion.active ? "active" : "paused"} />}
        >
          <div className="gd-offer-value">{formatPrice(promotion.amount)} off</div>
          <p>{data.vendors.find((vendor) => vendor.id === promotion.vendorId)?.name}</p>
          <p className="gd-muted">
            Minimum {formatPrice(promotion.minimum)} · {promotion.used}/{promotion.limit} uses
            <br />
            Ends {new Date(promotion.endsAt).toLocaleDateString()}
          </p>
          {can(role, "update", "promotions") && (
            <button
              className="gd-secondary"
              onClick={() =>
                mutation.mutate({ resource: "promotions", action: "update", id: promotion.id })
              }
            >
              {promotion.active ? "Pause offer" : "Activate offer"}
            </button>
          )}
        </Panel>
      ))}
    </div>
  );
}

export function SupportResource({ data, match, matchesStatus }: ResourceViewProps) {
  const tickets = data.supportTickets.filter(
    (ticket) => matchesStatus(ticket.status) && match(ticket.subject, ticket.id),
  );
  return (
    <Panel
      title="Support tickets"
      action={<span className="gd-panel-count">{tickets.length} total</span>}
    >
      {tickets.length ? (
        tickets.map((ticket) => (
          <Link
            className="gd-ticket-row"
            key={ticket.id}
            to="/dashboard/support/$id"
            params={{ id: ticket.id }}
          >
            <span className="gd-family-plum">
              <Mail size={21} />
            </span>
            <div>
              <strong>{ticket.subject}</strong>
              <small>
                {ticket.messages.length} messages · {ticket.priority} priority{" "}
                {ticket.demo && "· Demo data"}
              </small>
            </div>
            <Badge status={ticket.status} />
            <ChevronRight size={16} />
          </Link>
        ))
      ) : (
        <Empty text="Create a ticket when you need help." />
      )}
    </Panel>
  );
}

export function NotificationsResource({ data, match }: ResourceViewProps) {
  const mutation = useDashboardMutation();
  const notifications = data.notifications.filter((notification) =>
    match(notification.title, notification.body),
  );
  return (
    <Panel
      title="Your notifications"
      action={
        <button
          className="gd-text-btn"
          disabled={!data.notifications.some((notification) => !notification.read)}
          onClick={() => mutation.mutate({ resource: "notifications", action: "update" })}
        >
          Mark all read
        </button>
      }
    >
      {notifications.length ? (
        notifications.map((notification) => (
          <div
            className={`gd-ticket-row ${notification.read ? "" : "gd-unread"}`}
            key={notification.id}
          >
            <Bell size={22} />
            <div>
              <strong>{notification.title}</strong>
              <small>{notification.body}</small>
            </div>
            {!notification.read && (
              <button
                className="gd-secondary"
                onClick={() =>
                  mutation.mutate({
                    resource: "notifications",
                    action: "update",
                    id: notification.id,
                  })
                }
              >
                Read
              </button>
            )}
          </div>
        ))
      ) : (
        <Empty text="No notifications match this search." />
      )}
    </Panel>
  );
}

export function ActivityResource({ data, match }: ResourceViewProps) {
  const logs = data.activityLogs.filter((activity) => match(activity.title));
  return (
    <Panel title="Workspace activity">
      {logs.length ? (
        logs.map((activity) => (
          <div className="gd-activity-row" key={activity.id}>
            <span className="gd-family-green">
              <ShieldCheck size={18} />
            </span>
            <div>
              <strong>{activity.title}</strong>
              <small>
                {new Date(activity.date).toLocaleString()} {activity.demo && "· Demo data"}
              </small>
            </div>
          </div>
        ))
      ) : (
        <Empty text="No activity matches this search." />
      )}
    </Panel>
  );
}
