"use client";
import { Link, useNavigate } from "@/lib/navigation";
import { ProfileShell, ProfileOrderCard, useProfileData } from "./profile-shell";
import { matchesHistoryFilter, displayOrderNumber, type HistoryFilter } from "@/lib/order-status";
export function ProfileOrders({ filter, q }: { filter: HistoryFilter; q: string }) {
  const {orders,loading} = useProfileData(); const navigate = useNavigate();
  const filtered = orders.filter((order) => matchesHistoryFilter(order,filter) && (!q || `${displayOrderNumber(order)} ${order.items.map((item) => item.name).join(" ")}`.toLowerCase().includes(q.toLowerCase())));
  return <ProfileShell title="My Orders"><nav className="ot-filters" aria-label="Filter my orders">{([['all',`All (${orders.length})`],['delivered',`Delivered (${orders.filter(o=>matchesHistoryFilter(o,'delivered')).length})`],['preparing',`Preparing (${orders.filter(o=>matchesHistoryFilter(o,'preparing')).length})`],['on-the-way',`On the Way (${orders.filter(o=>matchesHistoryFilter(o,'on-the-way')).length})`]] as const).map(([value,label]) => <Link key={value} to="/profile/orders" search={{filter:value,q:q || undefined}} replace className={value===filter?'is-active':''}>{label}</Link>)}</nav>
  <label className="profile-search"><span>Search orders</span><input type="search" value={q} onChange={(event) => void navigate({to:"/profile/orders",search:{filter,q:event.target.value || undefined},replace:true})} placeholder="Order ID or food name"/></label>
  {loading ? <p role="status">Loading your orders…</p> : filtered.length ? <div className="profile-order-list">{filtered.map((order) => <ProfileOrderCard key={order.id} order={order}/>)}</div> : <section className="profile-card"><h2>No matching orders</h2><p>Try another filter or discover your next favourite.</p><Link to="/menu" className="ot-primary">Browse Food</Link></section>}</ProfileShell>;
}
