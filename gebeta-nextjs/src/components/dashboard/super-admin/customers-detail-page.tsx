"use client";
import { useState } from "react";
import { Link } from "@/lib/navigation";
import { ArrowLeft, KeyRound, LogOut, MessageSquarePlus, ShieldCheck } from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import { orderNumber } from "@/lib/order-status";
import {
  computeCustomerMetrics,
  getCustomerSegments,
  type SafeCustomer,
} from "@/services/dashboard/customer-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import { useDashboardMutation } from "../hooks";
import { ChangeCustomerStatusDialog, CustomerNoteDialog, EditCustomerDialog } from "./customers-dialogs";
import { DetailList, dateLabel, initials } from "./page-utils";
import { EmptyState, InlineNotice, SectionPanel, Status } from "./ui";

const TABS = [
  { id: "profile", label: "Profile" },
  { id: "personal", label: "Personal Info" },
  { id: "orders", label: "Orders" },
  { id: "payments", label: "Payments" },
  { id: "reviews", label: "Reviews" },
  { id: "addresses", label: "Addresses" },
  { id: "support", label: "Support" },
  { id: "security", label: "Activity & Security" },
  { id: "notes", label: "Internal Notes" },
] as const;

export function SuperAdminCustomerDetailPage({
  customer,
  data,
}: {
  customer: SafeCustomer;
  data: DashboardData;
}) {
  const mutation = useDashboardMutation();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("profile");
  const [nowMs] = useState(() => Date.now());
  const [showStatus, setShowStatus] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [newSeg, setNewSeg] = useState("");
  const [delReason, setDelReason] = useState("");

  const metrics = computeCustomerMetrics(customer, data.orders, data.payments, data.refunds, nowMs);
  const segments = getCustomerSegments(customer, data.orders, nowMs);
  const orders = data.orders.filter((o) => o.customer_id === customer.id);
  const orderIds = new Set(orders.map((o) => o.id));
  const payments = data.payments.filter((p) => orderIds.has(p.orderId));
  const refunds = data.refunds.filter((r) => orderIds.has(r.orderId));
  const reviews = (data.superAdmin?.reviews ?? []).filter((r) => r.customerId === customer.id);
  const tickets = data.supportTickets.filter((t) => t.accountId === customer.id);

  return (
    <div className="gd-sa-page-stack">
      <Link className="gd-back-link" to="/dashboard/customers">
        <ArrowLeft size={16} aria-hidden="true" /> All customers
      </Link>

      <section className="gd-sa-biz-header">
        <div className="gd-sa-biz-header-main">
          <span className="gd-avatar" style={{ width: 56, height: 56, fontSize: 18 }}>{initials(customer.name)}</span>
          <div className="gd-sa-biz-identity">
            <div className="gd-sa-badge-row">
              <h1>{customer.name}</h1>
              <span className="gd-sa-biz-id">{customer.id}</span>
            </div>
            <p>{customer.email} · {customer.phone} · Joined {dateLabel(customer.createdAt)}</p>
            <div className="gd-sa-badge-row">
              <Status domain="account" value={customer.status ?? "active"} />
              <Status domain="verification" value={customer.verified || customer.phoneVerified ? "verified" : "pending"} />
              {segments.map((s) => <span className="gd-sa-cat-chip" key={s}>{s}</span>)}
            </div>
          </div>
        </div>
        <div className="gd-sa-biz-header-actions">
          <button type="button" className="gd-secondary" onClick={() => setShowEdit(true)}>Edit profile</button>
          <button type="button" className="gd-secondary" onClick={() => setShowNote(true)}>
            <MessageSquarePlus size={14} aria-hidden="true" /> Add note
          </button>
          <button type="button" className="gd-sa-danger" onClick={() => setShowStatus(true)}>
            {customer.status === "suspended" || customer.status === "blocked" ? "Restore / Status" : "Restrict / Status"}
          </button>
        </div>
      </section>

      <nav className="gd-sa-tabs gd-sa-tabs-wrap" aria-label="Customer profile sections">
        {TABS.map((t) => (
          <button type="button" key={t.id} className={tab === t.id ? "active" : ""} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </nav>

      {tab === "profile" && (
        <div className="gd-sa-page-stack">
          <div className="gd-sa-mini-grid">
            <div className="gd-sa-mini-stat"><span>Completed orders</span><strong>{metrics.completedOrders}</strong></div>
            <div className="gd-sa-mini-stat"><span>Cancelled orders</span><strong>{metrics.cancelledOrders}</strong></div>
            <div className="gd-sa-mini-stat"><span>Lifetime value (delivered)</span><strong>{formatPrice(metrics.lifetimeValue)}</strong></div>
            <div className="gd-sa-mini-stat"><span>Avg. order value</span><strong>{formatPrice(metrics.avgOrderValue)}</strong></div>
          </div>
          <SectionPanel title="Manual segments (shared with Promotions)">
            <div className="gd-sa-inline-form">
              <input value={newSeg} onChange={(e) => setNewSeg(e.target.value)} placeholder="Add manual segment tag..." />
              <button type="button" className="gd-secondary" disabled={!newSeg.trim()} onClick={() => { void mutation.mutateAsync({ resource: "customers", action: "update", id: customer.id, value: "segment_add", name: newSeg.trim() }); setNewSeg(""); }}>Add</button>
            </div>
            <div className="gd-sa-cat-chips gd-sa-spacer-xs">
              {(customer.manualSegments ?? []).map((s) => (
                <span className="gd-sa-cat-chip" key={s}>
                  {s} <button type="button" aria-label={`Remove ${s}`} onClick={() => void mutation.mutateAsync({ resource: "customers", action: "update", id: customer.id, value: "segment_remove", name: s })}>×</button>
                </span>
              ))}
            </div>
          </SectionPanel>
        </div>
      )}

      {tab === "personal" && (
        <SectionPanel title="Personal information & verification" action={<button type="button" className="gd-secondary" onClick={() => setShowEdit(true)}>Edit</button>}>
          <DetailList
            items={[
              ["Full name", customer.name],
              ["Customer ID", customer.id],
              ["Email", `${customer.email} · ${customer.verified ? "Verified" : "Unverified"}`],
              ["Phone", `${customer.phone} · ${customer.phoneVerified ? "Verified" : "Unverified"}`],
              ["City", customer.city ?? "Addis Ababa"],
              ["Preferred language", customer.preferredLanguage ?? "EN"],
            ]}
          />
          <div className="gd-sa-quick-actions gd-sa-spacer-sm">
            <button type="button" className="gd-secondary" onClick={() => void mutation.mutateAsync({ resource: "customers", action: "update", id: customer.id, value: "verify", payload: { verified: !customer.verified } })}>
              <ShieldCheck size={14} aria-hidden="true" /> {customer.verified ? "Unverify email" : "Verify email"}
            </button>
            <button type="button" className="gd-secondary" onClick={() => void mutation.mutateAsync({ resource: "customers", action: "update", id: customer.id, value: "verify", payload: { phoneVerified: !customer.phoneVerified } })}>
              <ShieldCheck size={14} aria-hidden="true" /> {customer.phoneVerified ? "Unverify phone" : "Verify phone"}
            </button>
          </div>
        </SectionPanel>
      )}

      {tab === "orders" && (
        <SectionPanel title={`Order history (${orders.length})`}>
          {orders.map((o) => (
            <Link className="gd-sa-rank-row" to="/dashboard/orders/$id" params={{ id: o.id }} key={o.id}>
              <div><strong>{orderNumber(o.id)}</strong><small>{dateLabel(o.created_at)} · {o.zone}</small></div>
              <Status domain="order" value={o.status} />
              <b>{formatPrice(o.subtotal + o.delivery_fee - (o.discount ?? 0))}</b>
            </Link>
          ))}
          {!orders.length && <EmptyState compact title="No orders yet" text="Customer purchases will appear here." />}
        </SectionPanel>
      )}

      {tab === "payments" && (
        <SectionPanel title="Payments & refunds (read-oriented)">
          <div className="gd-sa-mini-grid cols-2 gd-sa-spacer-xs">
            <div className="gd-sa-mini-stat"><span>Paid total</span><strong>{formatPrice(metrics.paidTotal)}</strong></div>
            <div className="gd-sa-mini-stat"><span>Approved refunds</span><strong>{formatPrice(metrics.refundedTotal)}</strong></div>
          </div>
          {payments.map((p) => (
            <div className="gd-sa-rank-row" key={p.id}>
              <div><strong>{p.id}</strong><small>{p.method} · {dateLabel(p.date)}</small></div>
              <Status domain="payment" value={p.status} />
              <b>{formatPrice(p.amount)}</b>
            </div>
          ))}
          {refunds.length > 0 && <p className="gd-sa-kpi-note gd-sa-spacer-xs">{refunds.length} refund record(s) linked to this customer.</p>}
        </SectionPanel>
      )}

      {tab === "reviews" && (
        <SectionPanel title={`Reviews submitted (${reviews.length})`}>
          {reviews.map((r) => (
            <div className="gd-sa-event-item" key={r.id}>
              <strong>{"★".repeat(r.rating)} · {r.status}</strong>
              <p>{r.comment}</p>
              <small>{dateLabel(r.date)}</small>
            </div>
          ))}
          {!reviews.length && <EmptyState compact title="No reviews" text="Reviews submitted by this customer appear here." />}
        </SectionPanel>
      )}

      {tab === "addresses" && (
        <SectionPanel title="Saved delivery addresses">
          {(customer.addresses ?? []).map((a) => (
            <div className="gd-sa-doc-row" key={a.id}>
              <div><strong>{a.label}{a.isDefault ? " (Default)" : ""}</strong><small>{a.recipientName} · {a.street}, {a.area}, {a.city}</small></div>
              <button type="button" className="gd-secondary" onClick={() => void mutation.mutateAsync({ resource: "customers", action: "update", id: customer.id, value: "address_toggle", payload: { addressId: a.id } })}>{a.active ? "Deactivate" : "Reactivate"}</button>
            </div>
          ))}
          {!(customer.addresses?.length) && <EmptyState compact title="No saved addresses" text="Addresses from customer profiles appear here." />}
        </SectionPanel>
      )}

      {tab === "support" && (
        <SectionPanel title={`Support tickets (${tickets.length})`}>
          {tickets.map((t) => (
            <div className="gd-sa-rank-row" key={t.id}>
              <div><strong>{t.subject}</strong><small>{dateLabel(t.date)}</small></div>
              <Status domain="dispute" value={t.status} />
            </div>
          ))}
          {!tickets.length && <EmptyState compact title="No support tickets" text="No complaints recorded." />}
        </SectionPanel>
      )}

      {tab === "security" && (
        <SectionPanel title="Activity, security & controlled deletion">
          <InlineNotice tone="info">Customer passwords are never accessible. Security actions below record local demo events only.</InlineNotice>
          <div className="gd-sa-quick-actions gd-sa-spacer-sm">
            <button type="button" className="gd-secondary" onClick={() => void mutation.mutateAsync({ resource: "customers", action: "update", id: customer.id, value: "reset" })}>
              <KeyRound size={14} aria-hidden="true" /> Reset password (demo)
            </button>
            <button type="button" className="gd-sa-danger" onClick={() => void mutation.mutateAsync({ resource: "customers", action: "update", id: customer.id, value: "revoke_sessions" })}>
              <LogOut size={14} aria-hidden="true" /> Revoke sessions (demo)
            </button>
          </div>
          <div className="gd-sa-inline-form gd-sa-spacer-sm">
            <input value={delReason} onChange={(e) => setDelReason(e.target.value)} placeholder="Controlled deletion request reason (retains order history)..." />
            <button type="button" className="gd-secondary" disabled={!delReason.trim()} onClick={() => { void mutation.mutateAsync({ resource: "customers", action: "update", id: customer.id, value: "deletion_request", message: delReason.trim() }); setDelReason(""); }}>Log deletion request</button>
          </div>
          <div className="gd-sa-event-list gd-sa-spacer-sm">
            {(customer.restrictions ?? []).map((r) => (
              <div className="gd-sa-event-item" key={r.id}><strong>Restriction: {r.type}</strong><p>{r.reason}</p><small>{r.actor} · {dateLabel(r.startedAt)}</small></div>
            ))}
            {(customer.securityEvents ?? []).map((e) => (
              <div className="gd-sa-event-item" key={e.id}><strong>{e.label}</strong><small>{e.actor} · {dateLabel(e.timestamp)}</small></div>
            ))}
            {(customer.activityHistory ?? []).slice(0, 10).map((e) => (
              <div className="gd-sa-event-item" key={e.id}><strong>{e.action}</strong>{e.detail && <p>{e.detail}</p>}<small>{e.actor} · {dateLabel(e.timestamp)}</small></div>
            ))}
          </div>
        </SectionPanel>
      )}

      {tab === "notes" && (
        <SectionPanel title="Internal notes (private)" action={<button type="button" className="gd-primary" onClick={() => setShowNote(true)}>Add note</button>}>
          {(customer.notes ?? []).map((n) => (
            <div className="gd-sa-event-item" key={n.id}><p>{n.text}</p><small>{n.author} · {dateLabel(n.createdAt)}</small></div>
          ))}
          {!(customer.notes?.length) && <EmptyState compact title="No internal notes" text="Private team notes will appear here." />}
        </SectionPanel>
      )}

      {showStatus && <ChangeCustomerStatusDialog customer={customer} onClose={() => setShowStatus(false)} />}
      {showEdit && <EditCustomerDialog customer={customer} onClose={() => setShowEdit(false)} />}
      {showNote && <CustomerNoteDialog customer={customer} onClose={() => setShowNote(false)} />}
    </div>
  );
}
