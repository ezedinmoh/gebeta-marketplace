"use client";
import { profileAvatar} from "@/lib/profile-assets";
import { useEffect, useState } from "react";
import { Link } from "@/lib/navigation";
import { ShoppingBag, MapPin, ReceiptText, CreditCard, UserRound, Headphones, Star, ShoppingCart } from "lucide-react";
import { ProfileShell, ProfileOrderCard, useProfileData } from "./profile-shell";
import { profileStats } from "@/lib/profile";

function Count({ value, digits = 0 }: { value: number; digits?: number }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setCount(value); return; }
    const start = performance.now(); let frame = 0;
    const tick = (now: number) => { const progress = Math.min(1, (now - start) / 650); setCount(value * (1 - (1 - progress) ** 3)); if (progress < 1) frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick); return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{count.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}</>;
}
const actions = [
  { to: "/menu", label: "Browse Food", icon: ShoppingBag },
  { to: "/track", label: "Track Order", icon: MapPin },
  { to: "/profile/orders", label: "My Orders", icon: ReceiptText },
  { to: "/profile/spending", label: "Spending", icon: CreditCard },
  { to: "/profile/manage", label: "Profile Management", icon: UserRound },
  { to: "/profile/support", label: "Help & Support", icon: Headphones },
] as const;
export function ProfileHome() {
  const { profile, orders, loading } = useProfileData(); const stats = profileStats(orders);
  return <ProfileShell title="Your Gebeta" home><section className="profile-welcome">
    <div><h2>Welcome back,<br/>{profile.name}! 👋</h2><p>Good Food. Closer to You.</p></div>
    <img className="profile-mascot" src={profile?.avatar ?? profileAvatar} alt="Your Gebeta food companion" width={200} height={200} fetchPriority="high"/>
  </section>
  {loading ? <p role="status">Loading your profile…</p> : <><section className="profile-stats" aria-label="Your order statistics">
    <div><ShoppingCart/><strong><Count value={stats.count}/></strong><span>Total Orders</span></div>
    <div><CreditCard/><strong>ETB <Count value={stats.spent}/></strong><span>Total Spent</span></div>
    <div><Star/><strong>{stats.rating ? <Count value={stats.rating} digits={1}/> : "—"}</strong><span>Your Rating</span></div>
    <div><CreditCard/><strong><Count value={stats.methods}/></strong><span>Payment Methods</span></div>
  </section><h2 className="profile-section-title">Quick Actions</h2><nav className="profile-actions" aria-label="Profile quick actions">{actions.map(({to,label,icon:Icon}) => <Link key={to} to={to}><Icon size={25}/><span>{label}</span></Link>)}</nav>
  <div className="profile-section-heading"><h2>Recent Order</h2><Link to="/profile/orders">View All →</Link></div>
  {orders[0] ? <ProfileOrderCard order={orders[0]}/> : <section className="profile-card"><h3>Your next favourite awaits.</h3><p>You haven’t placed an order yet.</p><Link to="/menu" className="ot-primary">Browse Food</Link></section>}</>}
  </ProfileShell>;
}
