"use client";
import { placeholderTransactions, isPlaceholderOrder } from "@/lib/profile-placeholder";
import { Link } from "@/lib/navigation";
import { CreditCard, Headphones, CircleHelp, MessageSquare, ChevronRight } from "lucide-react";
import { ProfileShell, useProfileData } from "./profile-shell";
import { profileStats } from "@/lib/profile";
import { formatOrderDate, orderNumberForId } from "@/lib/order-status";
import { formatPrice } from "@/lib/catalog";
import type { Order } from "@/services/types";
export function TransactionList({orders,filter='all'}:{orders:Order[];filter?:string}) {
 const transactions=placeholderTransactions(orders).filter(t=>!t.refund||orders.some(o=>isPlaceholderOrder(o.id))).filter(t=>filter==='refunds'?t.refund:filter==='chapa'?t.method==='Chapa':filter==='transfer'?t.method==='Direct Bank Transfer':true);
 return <div className="profile-transactions">{transactions.map(t=><Link key={t.id} to="/orders/$id" params={{id:t.orderId}}><span className="profile-transaction-icon"><CreditCard size={20}/></span><div><strong>{t.refund?'Refund':t.method}</strong><small>{orderNumberForId(t.orderId, orders)} · {formatOrderDate(t.date)}</small><small>{t.refund?'Refund recorded':orders.find(o=>o.id===t.orderId)?.checkout?.paymentStatus==='PAID'?'Paid':'Payment not confirmed'}</small></div><b>{t.refund?'+':'−'}{formatPrice(t.amount)}</b></Link>)}</div>;
}
export function ProfileSpending() {
  const {orders} = useProfileData(); const stats = profileStats(orders);
  return <ProfileShell title="Spending & Support"><section className="profile-spent"><CreditCard size={31}/><p>Total Spent (ETB)</p><h2>{stats.spent.toLocaleString('en-US')}</h2><div><span>This month: {formatPrice(stats.monthSpent)}</span><span>{stats.monthCount} paid order{stats.monthCount===1?'':'s'}</span></div></section>
  <div className="profile-section-heading"><h2>Transaction History</h2><Link to="/profile/transactions">View All →</Link></div>{orders.length ? <TransactionList orders={orders.slice(0,3)}/> : <p>No transactions yet.</p>}
  <h2 className="profile-section-title">Need Help?</h2><nav className="profile-setting-links"><Link to="/profile/support"><Headphones/><div><strong>Contact Support</strong><small>Get help with your order</small></div><ChevronRight/></Link><Link to="/profile/support"><CircleHelp/><div><strong>FAQs</strong><small>Find answers to common questions</small></div><ChevronRight/></Link><Link to="/profile/feedback"><MessageSquare/><div><strong>Send Feedback</strong><small>Share your suggestions</small></div><ChevronRight/></Link></nav></ProfileShell>;
}
export function ProfileTransactions({filter}:{filter:string}) {
  const {orders} = useProfileData();
  return <ProfileShell title="Transaction History"><nav className="ot-filters" aria-label="Transaction filters">{['all','chapa','transfer','refunds'].map(value=><Link key={value} to="/profile/transactions" search={{filter:value}} replace className={filter===value?'is-active':''}>{value==='all'?'All':value==='transfer'?'Transfer':value[0]!.toUpperCase()+value.slice(1)}</Link>)}</nav><TransactionList orders={orders} filter={filter}/></ProfileShell>;
}
