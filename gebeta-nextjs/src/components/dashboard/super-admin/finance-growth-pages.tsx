import { useState } from "react";
import {
  BadgePercent,
  CheckCircle2,
  Clock3,
  Headphones,
  MessageSquareText,
  Pause,
  Play,
  Plus,
  Send,
  Tags,
  UserRound,
  XCircle,
} from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import type { Promotion, SupportTicket } from "@/services/dashboard/types";
import { useDashboardMutation } from "../hooks";
import { DataTable } from "./data-table";
import { SuperAdminFinancePage } from "./finance-page";
import { GrowthPromotionsEntry } from "./growth-page";
import {
  DetailDrawer,
  EmptyState,
  MetricCard,
  PageHeader,
  RelativeTime,
  SectionPanel,
  Status,
} from "./ui";
import { DetailList, SearchToolbar, type SuperAdminPageProps } from "./page-utils";

const contains = (q: string, ...values: Array<string | number | undefined>) => values.join(" ").toLowerCase().includes(q.trim().toLowerCase());

export { SuperAdminFinancePage as FinancePage, GrowthPromotionsEntry as PromotionsPage };

export function SupportPage({ data, q, setQ, status, setStatus }: SuperAdminPageProps) {
  const [nowMs] = useState(() => Date.now());
  const tickets = data.supportTickets.filter((ticket) => (status === "all" || ticket.status === status) && contains(q, ticket.id, ticket.subject, ticket.priority, data.accounts.find((account) => account.id === ticket.accountId)?.name));
  const [selectedId, setSelectedId] = useState(data.supportTickets[0]?.id ?? "");
  const active = tickets.find((ticket) => ticket.id === selectedId) ?? tickets[0];
  return <div className="gd-sa-page-stack">
    <PageHeader title="Help & Support" description="A focused three-pane inbox for customer conversations, assignment, SLA and internal notes." actions={<span className="gd-secondary"><Headphones size={15} />{data.supportTickets.filter((ticket) => ticket.status !== "resolved").length} open</span>} />
    <div className="gd-sa-grid-4"><MetricCard label="Open conversations" value={data.supportTickets.filter((ticket) => ticket.status !== "resolved").length} icon={MessageSquareText} tone="plum" detail="Across the support queue" /><MetricCard label="High priority" value={data.supportTickets.filter((ticket) => ticket.priority === "high" && ticket.status !== "resolved").length} icon={XCircle} tone="red" detail="Needs a faster response" /><MetricCard label="SLA at risk" value={data.supportTickets.filter((ticket) => ticket.status !== "resolved" && nowMs - new Date(ticket.date).getTime() > 4 * 3600000).length} icon={Clock3} tone="orange" detail="Older than four hours" /><MetricCard label="Resolved" value={data.supportTickets.filter((ticket) => ticket.status === "resolved").length} icon={CheckCircle2} tone="green" detail="Demo conversations" /></div>
    <SearchToolbar q={q} setQ={setQ} status={status} setStatus={setStatus} choices={[["all", "All conversations"], ["open", "Open"], ["resolved", "Resolved"]]} placeholder="Search ticket, customer or priority…" />
    {active ? <div className="gd-sa-support-layout">
      <section className="gd-sa-support-list"><header><h2>Inbox <span className="gd-sa-record-count">{tickets.length}</span></h2></header><div>{tickets.map((ticket) => <button className={`gd-sa-support-ticket ${active.id === ticket.id ? "active" : ""}`} key={ticket.id} onClick={() => setSelectedId(ticket.id)}><strong>{ticket.subject}</strong><small>{data.accounts.find((account) => account.id === ticket.accountId)?.name ?? "Demo customer"}</small><small><RelativeTime date={ticket.date} /> · {ticket.priority} · {ticket.status}</small></button>)}</div></section>
      <SupportConversation key={active.id} ticket={active} data={data} />
      <SupportContext key={`${active.id}-context`} ticket={active} data={data} />
    </div> : <EmptyState title="No conversations match" text="Clear the search or choose another status to see the support inbox." />}
  </div>;
}

function SupportConversation({ ticket, data }: { ticket: SupportTicket; data: SuperAdminPageProps["data"] }) {
  const mutation = useDashboardMutation();
  const [reply, setReply] = useState("");
  const [noteMode, setNoteMode] = useState(false);
  const customer = data.accounts.find((account) => account.id === ticket.accountId);
  return <section className="gd-sa-support-thread"><header><div><h2>{ticket.subject}</h2><small>{ticket.id} · {customer?.name ?? "Demo customer"}</small></div><Status value={ticket.status} /></header><div className="gd-sa-thread">{ticket.messages.map((message) => <article className={`gd-sa-thread-message ${message.sender.includes("Internal") ? "own" : ""}`} key={message.id}><strong>{message.sender}</strong><p>{message.body}</p><small><RelativeTime date={message.date} />{message.internal ? " · Internal only" : " · Demo message"}</small></article>)}</div><form className="gd-sa-form-stack" onSubmit={(event) => { event.preventDefault(); if (!reply.trim()) return; mutation.mutate({ resource: "support", action: "update", id: ticket.id, ...(noteMode ? { value: "note" as const } : {}), message: reply }); setReply(""); }}>
    <div className="gd-sa-reply-tools"><select aria-label="Canned replies" defaultValue="" onChange={(event) => setReply(event.target.value)}><option value="">Choose a canned reply…</option><option value="Thanks for the details. We are reviewing the order timeline and will update this demo conversation.">Reviewing order timeline</option><option value="We have added your refund request to the demo review queue. No real refund has been issued.">Refund review</option><option value="Thanks for contacting Gebeta support. This demo conversation is saved locally.">General acknowledgement</option></select><button type="button" className={noteMode ? "gd-primary" : "gd-secondary"} onClick={() => setNoteMode(!noteMode)}>{noteMode ? "Internal note" : "Reply"}</button></div>
    <textarea required aria-label={noteMode ? "Internal note" : "Demo reply"} value={reply} onChange={(event) => setReply(event.target.value)} placeholder={noteMode ? "Visible to the internal team only…" : "Write a demo reply…"} />
    <div className="gd-sa-form-actions"><button type="button" className="gd-secondary" onClick={() => mutation.mutate({ resource: "support", action: "update", id: ticket.id })}>{ticket.status === "resolved" ? "Reopen" : "Resolve"}</button><button className="gd-primary" disabled={mutation.isPending}><Send size={14} />{noteMode ? "Save internal note" : "Save demo reply"}</button></div>
  </form></section>;
}

function SupportContext({ ticket, data }: { ticket: SupportTicket; data: SuperAdminPageProps["data"] }) {
  const [nowMs] = useState(() => Date.now());
  const mutation = useDashboardMutation();
  const [tags, setTags] = useState(ticket.tags?.join(", ") ?? "");
  const customer = data.accounts.find((account) => account.id === ticket.accountId);
  const staff = data.accounts.filter((account) => account.roles.some((role) => role !== "customer"));
  const slaMinutes = ticket.slaMinutes ?? (ticket.priority === "high" ? 60 : 240);
  const elapsed = Math.max(0, Math.floor((nowMs - new Date(ticket.date).getTime()) / 60000));
  return <aside className="gd-sa-support-context"><header><h2>Customer & case</h2></header><div className="gd-sa-page-stack">
    <div className="gd-sa-profile-summary"><span className="gd-avatar"><UserRound size={18} /></span><div><strong>{customer?.name ?? "Demo customer"}</strong><small>{customer?.email}</small></div></div>
    <DetailList items={[["Phone", customer?.phone ?? "Not available"], ["Business", data.vendors.find((vendor) => vendor.id === ticket.shopId)?.name ?? "Platform"], ["Orders", data.orders.filter((order) => order.customer_id === ticket.accountId).length], ["SLA", elapsed > slaMinutes ? `${elapsed - slaMinutes} min over` : `${slaMinutes - elapsed} min left`]]} />
    <label className="gd-sa-form-stack">Assigned to<select aria-label="Assign support ticket" value={ticket.assignedTo ?? ""} onChange={(event) => mutation.mutate({ resource: "support", action: "update", id: ticket.id, value: "assign", name: event.target.value })}><option value="">Unassigned</option>{staff.map((member) => <option value={member.name} key={member.id}>{member.name}</option>)}</select></label>
    <label className="gd-sa-form-stack">Priority<select aria-label="Ticket priority" value={ticket.priority} onChange={(event) => mutation.mutate({ resource: "support", action: "update", id: ticket.id, value: "priority", name: event.target.value })}><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
    <form className="gd-sa-form-stack" onSubmit={(event) => { event.preventDefault(); mutation.mutate({ resource: "support", action: "update", id: ticket.id, value: "tags", payload: { tags } }); }}><label>Tags<input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="refund, delivery, VIP" /></label><button className="gd-secondary"><Tags size={13} />Save tags</button></form>
    <p className="gd-sa-kpi-note">Replies and notes are stored locally. No customer email or SMS is sent.</p>
  </div></aside>;
}

export { ReportsPage, ActivityPage, NotificationsPage, SettingsPage } from "./insights-pages";
