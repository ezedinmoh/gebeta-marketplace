"use client";
import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@/lib/navigation";
import {
  ShoppingBag,
  Store,
  Bike,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  UtensilsCrossed,
  ClipboardCheck,
  Headphones,
} from "lucide-react";
import { dashboardQuery } from "@/services/dashboard/repository";
import { formatPrice } from "@/lib/catalog";
import { Stat, Panel, OrderList, DemoBadge } from "./shared";
import { RevenueChart, StatusChart } from "./charts";
import { visibleModules } from "./config";
import { SuperAdminOverview } from "./super-admin/overview";
import { BusinessOwnerDashboard } from "./business-dashboard";
import { RiderPartnerDashboard } from "./rider-partner-dashboard";
export function DashboardHome() {
  const { data } = useSuspenseQuery(dashboardQuery("dashboard"));
  const role = data.role!;
  const [today] = useState(() => new Date());
  if (role === "super_admin") return <SuperAdminOverview />;
  if (role === "seller") return <BusinessOwnerDashboard data={data} />;
  if (role === "delivery") return <RiderPartnerDashboard data={data} />;
  const active = data.orders.filter((o) => o.status === "picked_up");
  const pending = data.orders.filter((o) => o.status === "placed");
  const ready = data.orders.filter((o) => o.status === "ready");
  const delivered = data.orders.filter((o) => o.status === "delivered");
  const primary = "orders";
  const Accent = ClipboardCheck;
  return (
    <>
      <div className="gd-page-heading">
        <div>
          <span className="gd-eyebrow">YOUR GEBETA WORKSPACE</span>
          <h1>Dashboard overview</h1>
          <p>
            {today.toLocaleDateString("en", {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })}{" "}
            · Addis Ababa
          </p>
        </div>
        <div className="gd-heading-tools">
          <DemoBadge />
          <span className="gd-live">
            <i />
            Local workspace
          </span>
        </div>
      </div>
      <section className="gd-welcome">
        <div>
          <span>Welcome back, {data.account.name.split(" ")[0]} 👋</span>
          <h2>Keep Addis moving.</h2>
          <p>Your daily operations, all in one place.</p>
          <span className="gd-banner-pill">
            <CheckCircle2 size={14} />
            {data.vendors.filter((v) => v.status === "active").length} partner businesses · one
            connected platform
          </span>
        </div>
        <div className="gd-welcome-art">
          <Accent size={90} strokeWidth={1.3} aria-hidden="true" />
          <span className="gd-art-orbit" />
          <span className="gd-art-star">✦</span>
        </div>
      </section>
      <div className="gd-stats gd-stats-six">
        <Stat
          label="New orders"
          value={String(pending.length)}
          icon={ShoppingBag}
          to="/dashboard/orders"
        />
        <Stat
          label="Processing"
          value={String(data.orders.filter((o) => o.status === "accepted").length)}
          icon={UtensilsCrossed}
          tone="blue"
          to="/dashboard/orders"
        />
        <Stat
          label="Ready for pickup"
          value={String(ready.length)}
          icon={Store}
          tone="orange"
          to="/dashboard/delivery"
        />
        <Stat
          label="Active deliveries"
          value={String(active.length)}
          icon={Bike}
          tone="green"
          to="/dashboard/delivery"
        />
        <Stat
          label="Completed"
          value={String(delivered.length)}
          icon={CheckCircle2}
          tone="green"
          to="/dashboard/orders"
        />
        <Stat
          label="Issues"
          value={String(data.orders.filter((o) => o.issue).length)}
          icon={AlertCircle}
          tone="red"
          to="/dashboard/orders"
        />
      </div>
      <div className="gd-widget-grid gd-chart-grid">
        <RevenueChart data={data} title="Operations revenue trend" />
        <StatusChart data={data} />
      </div>
      <div className="gd-section-title">
        <h2>Quick actions</h2>
        <span>Make things happen.</span>
      </div>
      <div className="gd-quick-actions">
        {visibleModules(role)
          .filter((m) => [primary, "businesses", "reports", "support"].includes(m.id))
          .slice(0, 4)
          .map((m, i) => (
            <Link
              className={`gd-family-${["plum", "orange", "green", "blue"][i]}`}
              key={m.id}
              to={m.path as never}
            >
              <m.icon size={23} />
              <div>
                <strong>{m.label}</strong>
                <small>{m.description}</small>
              </div>
              <ArrowRight size={18} />
            </Link>
          ))}
      </div>
      <Panel
        title="Recent orders"
        action={
          <Link to="/dashboard/orders">
            View all <ArrowRight size={15} />
          </Link>
        }
      >
        <OrderList data={data} orders={data.orders} limit={5} />
      </Panel>
      <div className="gd-widget-grid gd-bottom-widgets">
        <Panel
          title="Top businesses"
          action={
            <Link to="/dashboard/businesses">
              View all <ArrowRight size={15} />
            </Link>
          }
        >
          {data.vendors.map((v, i) => {
            const orders = data.orders.filter((o) => o.shop_id === v.id);
            return (
              <Link
                to="/dashboard/businesses/$id"
                params={{ id: v.id }}
                className="gd-ranked"
                key={v.id}
              >
                <span>{i + 1}</span>
                <img src={v.cover} alt="" />
                <div>
                  <strong>{v.name}</strong>
                  <small>
                    {orders.length} orders · ★ {v.rating}
                  </small>
                </div>
                <b>{formatPrice(orders.reduce((s, o) => s + o.subtotal, 0))}</b>
              </Link>
            );
          })}
        </Panel>
        <Panel
          title="Recent activity"
          action={
            <Link to="/dashboard/activity">
              View all <ArrowRight size={15} />
            </Link>
          }
        >
          {(data.activityLogs.length
            ? data.activityLogs
            : data.notifications.map((n) => ({
                id: n.id,
                title: n.title,
                date: n.date,
                demo: n.demo,
              }))
          )
            .slice(0, 5)
            .map((a, i) => (
              <div className="gd-activity-row" key={a.id}>
                <span className={`gd-family-${i % 2 ? "orange" : "green"}`}>
                  <CheckCircle2 size={18} />
                </span>
                <div>
                  <strong>{a.title}</strong>
                  <small>
                    {new Date(a.date).toLocaleTimeString("en", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    {a.demo && "· Demo data"}
                  </small>
                </div>
              </div>
            ))}
          <div className="gd-info-note">
            <Headphones size={18} />
            <span>Need a hand? Your support workspace is one tap away.</span>
          </div>
        </Panel>
      </div>
    </>
  );
}
