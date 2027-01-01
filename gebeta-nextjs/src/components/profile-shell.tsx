"use client";
import { useEffect, type ReactNode } from "react";
import { Link } from "@/lib/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Bell, ChevronRight } from "lucide-react";
import { MarketplaceShell } from "./marketplace";
import { useAccount } from "./account-store";
import { getCurrentAccount } from "@/services/auth-service";
import { visibleOrders } from "@/services/checkout-service";
import { getPlaceholderProfile } from "@/lib/profile-placeholder";
import { useOrderUpdates } from "./order-tracking";
import { formatOrderDate, displayOrderNumber, statusBadge } from "@/lib/order-status";
import { formatPrice } from "@/lib/catalog";
import { getAppData } from "@/services/app-store";
import type { Order } from "@/services/types";

export function useProfileData() {
  const account = useAccount();
  const qc = useQueryClient();
  useOrderUpdates();
  useEffect(() => { const refresh=()=>void qc.invalidateQueries({queryKey:["private","profile"]});window.addEventListener("gebeta:profile",refresh);return()=>window.removeEventListener("gebeta:profile",refresh); },[qc]);
  const profile = useQuery({ queryKey: ["private", "profile", account.user?.id, account.name, account.phone], queryFn: async () => (await getCurrentAccount()) ?? getPlaceholderProfile(), enabled: account.ready });
  const orders = useQuery({ queryKey: ["local-orders", "profile", account.user?.id], queryFn: visibleOrders, enabled: account.ready });
  return { account, profile: profile.data ?? getPlaceholderProfile(), orders: orders.data ?? [], loading: !account.ready || profile.isPending || orders.isPending, isPlaceholder: !account.user };
}
export function ProfileShell({ title, children, home = false }: { title: string; children: ReactNode; home?: boolean }) {
  return <MarketplaceShell footer={false}><main className="profile-page"><div className="profile-container">
    <header className="profile-header"><Link to={home ? "/" : "/profile"} aria-label={home ? "Back to Home" : "Back to Profile"}><ArrowLeft size={23}/></Link><h1>{title}</h1><Link to="/profile/manage/notifications" aria-label="Notifications"><Bell size={22}/></Link></header>
    <div className="profile-workspace"><nav className="profile-desktop-nav" aria-label="Profile navigation">
      <strong>Your Gebeta</strong>
      <Link to="/profile" activeOptions={{ exact: true }}>Overview</Link>
      <Link to="/profile/orders">My Orders</Link>
      <Link to="/profile/spending">Spending & Support</Link>
      <Link to="/profile/transactions">Transaction History</Link>
      <Link to="/profile/manage">Profile Management</Link>
      <Link to="/profile/support">Help & Support</Link>
      <Link to="/profile/feedback">Send Feedback</Link>
    </nav><div className="profile-content">{children}</div></div>
  </div></main></MarketplaceShell>;
}
export function ProfileOrderCard({ order }: { order: Order }) {
  const first = order.items[0]; const image = getAppData().products.find((product) => product.id === first?.productId)?.image;
  const badge = statusBadge(order);
  return <Link to="/orders/$id" params={{ id: order.id }} className="profile-order">
    <img src={image} alt="" width={68} height={68} loading="lazy"/><div><strong>{displayOrderNumber(order)}</strong><span className={`ot-badge ot-tone-${badge.tone}`}>{badge.label}</span><small>{formatOrderDate(order.created_at)}</small></div><b>{formatPrice(order.subtotal + order.delivery_fee)}</b><ChevronRight size={17}/>
  </Link>;
}
