"use client";
import { Outlet, Link, useLocation, useNavigate } from "@/lib/navigation";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  Menu,
  Search,
  Bell,
  Moon,
  Sun,
  LogOut,
  X,
  ChevronDown,
  ArrowLeft,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { GebetaLogo } from "@/components/gebeta-logo";
import { dashboardQuery } from "@/services/dashboard/repository";
import { roleLabels } from "@/services/dashboard/policy";
import { visibleModules, bottomItems, modules } from "./config";
import { useAccount } from "@/components/account-store";
import { Toaster, toast } from "sonner";
import { SuperAdminShell } from "./super-admin/shell";
export function DashboardShell({ children }: { children?: ReactNode }) {
  const { data } = useSuspenseQuery(dashboardQuery("dashboard"));
  const role = data.role!;
  const location = useLocation();
  const nav = useNavigate();
  const query = useQueryClient();
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [dark, setDark] = useState(false);
  const [search, setSearch] = useState("");
  const [mobile, setMobile] = useState(false);
  const sidebar = useRef<HTMLElement>(null);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 679px)");
    const update = () => {
      setMobile(media.matches);
      if (!media.matches) setDrawer(false);
    };
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!drawer || !mobile) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const controls = () =>
      Array.from(
        sidebar.current?.querySelectorAll<HTMLElement>("a[href], button:not([disabled])") ?? [],
      ).filter((el) => el.getClientRects().length > 0);
    sidebar.current?.querySelector<HTMLElement>(".gd-drawer-close")?.focus();
    function keydown(event: KeyboardEvent) {
      if (event.key === "Escape") setDrawer(false);
      if (event.key !== "Tab") return;
      const items = controls();
      const first = items[0],
        last = items.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    document.addEventListener("keydown", keydown);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", keydown);
      previous?.focus();
    };
  }, [drawer, mobile]);
  const home = location.pathname === "/dashboard";
  const current = modules
    .filter((m) => m.id !== "dashboard" && (location.pathname === m.path || location.pathname.startsWith(`${m.path}/`)))
    .toSorted((a, b) => b.path.length - a.path.length)[0];
  const title = location.pathname.endsWith("/more") ? "More" : (current?.label ?? "Details");
  const items = visibleModules(role);
  const unread = data.notifications.filter((n) => !n.read).length;
  async function searchSubmit(e: FormEvent) {
    e.preventDefault();
    const match = items.find((m) => m.label.toLowerCase().includes(search.toLowerCase()));
    if (match && search.trim()) await nav({ to: match.path as never });
    else toast("Choose a module from the navigation.");
  }
  async function refresh() {
    await query.invalidateQueries({ queryKey: ["private", "dashboard"] });
    toast.success("Workspace refreshed");
  }
  if (role === "super_admin") return <SuperAdminShell data={data}>{children}</SuperAdminShell>;

  return (
    <div className={`gd-app ${dark ? "gd-dark" : ""} ${collapsed ? "gd-collapsed" : ""}`}>
      {drawer && (
        <button
          className="gd-scrim"
          aria-label="Close navigation"
          onClick={() => setDrawer(false)}
        />
      )}
      <aside
        ref={sidebar}
        id="workspace-navigation"
        className={`gd-sidebar ${drawer ? "is-open" : ""}`}
        inert={mobile && !drawer}
        aria-label="Workspace menu"
      >
        <div className="gd-sidebar-brand">
          <Link to="/dashboard" activeOptions={{ exact: true }} activeProps={{}} aria-label="Gebeta dashboard">
            <img className="gd-rail-symbol" src="/gebeta-symbol.svg" alt="" />
            <GebetaLogo variant="white" tagline />
          </Link>
          <button
            className="gd-drawer-close gd-icon-btn"
            aria-label="Close menu"
            onClick={() => setDrawer(false)}
          >
            <X />
          </button>
        </div>
        <div className="gd-workspace-label">{roleLabels[role]} workspace</div>
        <nav aria-label="Workspace navigation">
          {items
            .filter((m) => !["profile", "notifications", "history", "performance"].includes(m.id))
            .map((m) => (
              <Link
                key={m.id}
                to={m.path as never}
                activeOptions={{ exact: true }}
                activeProps={{}}
                title={m.label}
                onClick={() => setDrawer(false)}
                className={
                  (m.id === "dashboard" ? home : location.pathname === m.path || location.pathname.startsWith(`${m.path}/`))
                    ? "active"
                    : ""
                }
                aria-current={
                  (m.id === "dashboard" ? home : location.pathname === m.path || location.pathname.startsWith(`${m.path}/`))
                    ? "page"
                    : undefined
                }
              >
                <m.icon size={20} />
                <span>{m.label}</span>
                {m.id === "orders" && (
                  <b>{data.orders.filter((o) => o.status === "placed").length}</b>
                )}
              </Link>
            ))}
        </nav>
        <div className="gd-sidebar-bottom">
          <div className="gd-promo-card">
            <ShieldCheck size={26} />
            <strong>
              Good food.
              <br />
              Better together.
            </strong>
            <p>Your community, one workspace.</p>
            <Link to="/" activeOptions={{ exact: true }} activeProps={{}} onClick={() => setDrawer(false)}>
              Visit marketplace ↗
            </Link>
          </div>
          <Link className="gd-sidebar-user" to="/dashboard/profile" onClick={() => setDrawer(false)}>
            <span className="gd-avatar">
              {data.account.name
                .split(" ")
                .map((p) => p[0])
                .slice(0, 2)
                .join("")}
              <i />
            </span>
            <div>
              <strong>{data.account.name}</strong>
              <small>{roleLabels[role]}</small>
            </div>
            <ChevronDown size={15} />
          </Link>
        </div>
      </aside>
      <div className="gd-workarea">
        <header className="gd-topbar">
          <button
            className="gd-icon-btn"
            aria-label={home ? "Open navigation" : "Back to dashboard"}
            aria-controls="workspace-navigation"
            aria-expanded={mobile ? drawer : !collapsed}
            onClick={() => {
              if (!home && window.innerWidth < 680) void nav({ to: "/dashboard" });
              else if (window.innerWidth < 680) setDrawer(true);
              else setCollapsed(!collapsed);
            }}
          >
            {home ? (
              <Menu size={23} />
            ) : (
              <>
                <Menu className="gd-desktop-only" size={23} />
                <ArrowLeft className="gd-mobile-only" size={23} />
              </>
            )}
          </button>
          <div className="gd-mobile-brand">{home ? <GebetaLogo /> : <strong>{title}</strong>}</div>
          <div className="gd-desktop-context">
            <span>WORKSPACE</span>
            <strong>{home ? "Overview" : title}</strong>
          </div>
          <form className="gd-global-search" onSubmit={searchSubmit}>
            <Search size={18} />
            <input
              aria-label="Search workspace"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                role === "seller"
                  ? "Search orders, products, payments…"
                  : role === "delivery"
                    ? "Search deliveries, earnings…"
                    : "Search orders, businesses, customers…"
              }
            />
            <kbd>↵</kbd>
          </form>
          <div className="gd-topbar-actions">
            <button
              className="gd-icon-btn gd-desktop-only"
              aria-label="Refresh workspace"
              onClick={refresh}
            >
              <RefreshCw size={19} />
            </button>
            <Link
              className="gd-icon-btn gd-bell"
              to="/dashboard/notifications"
              aria-label={`Notifications, ${unread} unread`}
            >
              <Bell size={21} />
              {unread > 0 && <b>{unread}</b>}
            </Link>
            <button
              className="gd-icon-btn gd-desktop-only"
              aria-label="Toggle dark theme"
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            <Link className="gd-top-user" to="/dashboard/profile">
              <span className="gd-avatar">
                {data.account.name
                  .split(" ")
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join("")}
              </span>
              <div>
                <strong>{data.account.name}</strong>
                <small>{roleLabels[role]}</small>
              </div>
              <ChevronDown size={16} />
            </Link>
          </div>
        </header>
        <main className="gd-content" key={location.pathname}>
          {children}
        </main>
        <footer className="gd-disclosure">
          Browser-only workspace · demo history is labelled · not production security
        </footer>
      </div>
      <nav className="gd-bottom-nav" aria-label="Dashboard tabs">
        {bottomItems(role).map((m) => (
          <Link
            key={m.path}
            to={m.path as never}
            activeOptions={{ exact: true }}
            activeProps={{}}
            className={
              (m.path === "/dashboard" ? home : location.pathname === m.path || location.pathname.startsWith(`${m.path}/`))
                ? "active"
                : ""
            }
            aria-current={
              (m.path === "/dashboard" ? home : location.pathname === m.path || location.pathname.startsWith(`${m.path}/`))
                ? "page"
                : undefined
            }
          >
            <m.icon size={21} />
            <span>{m.label}</span>
          </Link>
        ))}
      </nav>
      <Toaster position="top-center" richColors />
    </div>
  );
}
export function LogoutButton() {
  const account = useAccount();
  const nav = useNavigate();
  return (
    <button
      className="gd-logout"
      onClick={async () => {
        await account.signOut();
        await nav({ to: "/login" });
      }}
    >
      <LogOut size={19} />
      Log out
    </button>
  );
}
