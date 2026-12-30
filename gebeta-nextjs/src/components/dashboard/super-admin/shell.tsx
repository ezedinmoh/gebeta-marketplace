"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, Outlet, useLocation, useNavigate } from "@/lib/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Bell,
  ChevronDown,
  ChevronRight,
  Command,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Sun,
  UserRound,
  X,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { GebetaLogo } from "@/components/gebeta-logo";
import { useAccount } from "@/components/account-store";
import type { DashboardData } from "@/services/dashboard/repository";
import type { Resource } from "@/services/dashboard/types";
import { roleLabels } from "@/services/dashboard/policy";
import { bottomItems, modules, superAdminGroups } from "../config";
import { useDashboardMutation } from "../hooks";
import { CommandPalette } from "./command-palette";
import { useFocusTrap, useOutsideClick, useSuperAdminPrefs } from "./hooks";
import { initials } from "./page-utils";
import { DateRangePicker, DetailDrawer, RelativeTime, SuperAdminProvider } from "./ui";

const ROUTE_TITLES: Record<string, string> = {
  "/dashboard": "Overview",
  "/dashboard/more": "More",
  "/dashboard/finance/commissions": "Commissions",
  "/dashboard/finance/receipts": "Payment receipts",
  "/dashboard/finance/payments": "Payments",
  "/dashboard/finance/settlements": "Settlements",
  "/dashboard/finance/refunds": "Refunds",
  "/dashboard/finance/earnings": "Earnings",
  "/dashboard/delivery/map": "Live map",
  "/dashboard/delivery/riders": "Riders",
  "/dashboard/businesses/applications": "Applications",
  "/dashboard/settings/zones": "Delivery zones",
  "/dashboard/settings/business": "Business settings",
  "/dashboard/settings/payment-accounts": "Payment accounts",
};

function NavItem({
  moduleId,
  path,
  label,
  active,
  onClick,
}: {
  moduleId: Resource;
  path: string;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  const module = modules.find((item) => item.id === moduleId);
  if (!module) return null;
  return (
    <Link
      to={path as never}
      activeOptions={{ exact: true }}
      activeProps={{}}
      title={label}
      aria-current={active ? "page" : undefined}
      className={active ? "active" : ""}
      onClick={onClick}
    >
      <module.icon size={18} aria-hidden="true" />
      <span>{label}</span>
    </Link>
  );
}

export function SuperAdminShell({ data, children }: { data: DashboardData; children?: ReactNode }) {
  return (
    <SuperAdminProvider>
      <ShellContent data={data}>{children}</ShellContent>
    </SuperAdminProvider>
  );
}

function ShellContent({ data, children }: { data: DashboardData; children?: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const query = useQueryClient();
  const account = useAccount();
  const { collapsed, dark, toggleCollapsed, toggleDark } = useSuperAdminPrefs();
  const [drawer, setDrawer] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [closedGroups, setClosedGroups] = useState<Set<string>>(new Set());
  const [mobile, setMobile] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const mutation = useDashboardMutation();

  const unread = data.notifications.filter((notification) => !notification.read).length;
  const current = modules
    .filter(
      (module) =>
        module.id !== "dashboard" &&
        (location.pathname === module.path || location.pathname.startsWith(`${module.path}/`)),
    )
    .toSorted((a, b) => b.path.length - a.path.length)[0];
  const title = ROUTE_TITLES[location.pathname] ?? current?.label ?? "Workspace";
  const home = location.pathname === "/dashboard";
  const parentPath = (() => {
    if (home || location.pathname === "/dashboard/more") return null;
    const segments = location.pathname.split("/").filter(Boolean);
    if (segments.length >= 3) return `/${segments.slice(0, 2).join("/")}`;
    return null;
  })();
  const items = useMemo(
    () =>
      modules.filter(
        (module) =>
          !["profile", "notifications", "history", "performance", "deliveries", "earnings"].includes(
            module.id,
          ),
      ),
    [],
  );
  const userInitials = initials(data.account.name);

  useFocusTrap(sidebarRef, mobile && drawer, () => setDrawer(false));
  useOutsideClick(profileRef, profileOpen, () => setProfileOpen(false));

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
    const listener = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((open) => !open);
        return;
      }
      if (event.key === "Escape" && profileOpen && !commandOpen && !notificationsOpen && !drawer) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, [commandOpen, drawer, notificationsOpen, profileOpen]);

  useEffect(() => {
    setProfileOpen(false);
  }, [location.pathname]);

  function go(path: string) {
    setCommandOpen(false);
    setDrawer(false);
    void navigate({ to: path as never });
  }

  async function refresh() {
    await query.invalidateQueries({ queryKey: ["private", "dashboard"] });
    toast.success("Demo workspace refreshed");
  }

  function toggleGroup(label: string) {
    setClosedGroups((currentGroups) => {
      const next = new Set(currentGroups);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  }

  const isActive = (path: string) => {
    if (path === "/dashboard") return home;
    if (path === "/dashboard/finance") {
      return location.pathname === path || location.pathname === "/dashboard/finance/earnings";
    }
    if (path === "/dashboard/finance/payments") {
      return location.pathname === path || location.pathname === "/dashboard/finance/receipts";
    }
    if (path === "/dashboard/payouts") {
      return location.pathname === path || location.pathname === "/dashboard/finance/settlements";
    }
    if (path === "/dashboard/finance/commissions") return location.pathname === path;
    if (path === "/dashboard/delivery") {
      return location.pathname === path || location.pathname.startsWith(`${path}/`);
    }
    if (path === "/dashboard/refunds") {
      return location.pathname === path || location.pathname === "/dashboard/finance/refunds";
    }
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  return (
    <div className={`gd-app gd-sa-app ${dark ? "gd-dark" : ""} ${collapsed ? "gd-collapsed" : ""}`}>
      <a className="gd-sa-skip-link" href="#sa-main-content">
        Skip to main content
      </a>
      {drawer && (
        <button
          type="button"
          className="gd-scrim"
          aria-label="Close navigation"
          onClick={() => setDrawer(false)}
        />
      )}
      <aside
        ref={sidebarRef}
        id="sa-workspace-navigation"
        className={`gd-sidebar gd-sa-sidebar ${drawer ? "is-open" : ""}`}
        aria-label="Super admin navigation"
        inert={mobile && !drawer}
      >
        <div className="gd-sidebar-brand gd-sa-sidebar-brand">
          <Link
            to="/dashboard"
            activeOptions={{ exact: true }}
            activeProps={{}}
            aria-label="Gebeta super admin dashboard"
            onClick={() => setDrawer(false)}
          >
            <img className="gd-rail-symbol" src="/gebeta-symbol.svg" alt="" />
            <GebetaLogo variant="white" tagline />
          </Link>
          <button
            type="button"
            className="gd-icon-btn gd-sa-collapse"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={toggleCollapsed}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
          <button
            type="button"
            className="gd-icon-btn gd-drawer-close"
            aria-label="Close menu"
            onClick={() => setDrawer(false)}
          >
            <X size={18} />
          </button>
        </div>
        <div className="gd-workspace-label">{roleLabels.super_admin} workspace · v12</div>
        <nav aria-label="Super admin modules">
          {superAdminGroups.map((group) => (
            <div
              className={`gd-sa-nav-group ${closedGroups.has(group.label) ? "is-closed" : ""}`}
              key={group.label}
            >
              <button
                type="button"
                className="gd-sa-nav-group-title"
                aria-expanded={!closedGroups.has(group.label)}
                onClick={() => toggleGroup(group.label)}
              >
                {group.label}
                <ChevronDown size={12} aria-hidden="true" />
              </button>
              <div className="gd-sa-nav-links">
                {group.label === "Finance" ? (
                  <>
                    <NavItem
                      moduleId="finance"
                      path="/dashboard/finance"
                      label="Overview"
                      active={isActive("/dashboard/finance")}
                      onClick={() => setDrawer(false)}
                    />
                    <NavItem
                      moduleId="finance"
                      path="/dashboard/finance/payments"
                      label="Payments"
                      active={isActive("/dashboard/finance/payments")}
                      onClick={() => setDrawer(false)}
                    />
                    <NavItem
                      moduleId="payouts"
                      path="/dashboard/payouts"
                      label="Payouts"
                      active={isActive("/dashboard/payouts")}
                      onClick={() => setDrawer(false)}
                    />
                    <NavItem
                      moduleId="disputes"
                      path="/dashboard/refunds"
                      label="Refunds & Disputes"
                      active={isActive("/dashboard/refunds")}
                      onClick={() => setDrawer(false)}
                    />
                    <NavItem
                      moduleId="finance"
                      path="/dashboard/finance/commissions"
                      label="Commissions"
                      active={isActive("/dashboard/finance/commissions")}
                      onClick={() => setDrawer(false)}
                    />
                  </>
                ) : (
                  group.ids.map((id) => {
                    const module = items.find((item) => item.id === id);
                    if (!module) return null;
                    const active = isActive(module.path);
                    return (
                      <Link
                        key={module.id}
                        to={module.path as never}
                        activeOptions={{ exact: true }}
                        activeProps={{}}
                        title={module.label}
                        aria-current={active ? "page" : undefined}
                        className={active ? "active" : ""}
                        onClick={() => setDrawer(false)}
                      >
                        <module.icon size={18} aria-hidden="true" />
                        <span>{module.label}</span>
                        {module.id === "orders" && (
                          <b>{data.orders.filter((order) => order.status === "placed").length}</b>
                        )}
                      </Link>
                    );
                  })
                )}
              </div>
            </div>
          ))}
        </nav>
        <div className="gd-sidebar-bottom">
          <div className="gd-promo-card">
            <strong>
              Good food.
              <br />
              Better together.
            </strong>
            <p>Super admin control centre.</p>
            <Link to="/" activeOptions={{ exact: true }} activeProps={{}} onClick={() => setDrawer(false)}>
              Visit marketplace ↗
            </Link>
          </div>
          <Link className="gd-sidebar-user gd-sa-sidebar-user" to="/dashboard/profile" onClick={() => setDrawer(false)}>
            <span className="gd-avatar">
              {userInitials}
              <i />
            </span>
            <div>
              <strong>{data.account.name}</strong>
              <small>{roleLabels.super_admin}</small>
            </div>
            <ChevronRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </aside>

      <div className="gd-workarea">
        <header className="gd-topbar">
          <button
            type="button"
            className="gd-icon-btn"
            aria-controls={mobile && parentPath ? undefined : "sa-workspace-navigation"}
            aria-expanded={mobile && parentPath ? undefined : mobile ? drawer : !collapsed}
            aria-label={
              mobile && parentPath
                ? "Back to parent workspace"
                : mobile
                  ? "Open navigation"
                  : collapsed
                    ? "Expand sidebar"
                    : "Collapse sidebar"
            }
            onClick={() => {
              if (mobile && parentPath) go(parentPath);
              else if (mobile) setDrawer(true);
              else toggleCollapsed();
            }}
          >
            {mobile && parentPath ? <ArrowLeft size={21} /> : <Menu size={21} />}
          </button>
          <div className="gd-sa-mobile-title">{title}</div>
          <div className="gd-sa-topbar-breadcrumb">
            <span>Gebeta</span>
            <ChevronRight size={13} aria-hidden="true" />
            <strong>{title}</strong>
          </div>
          <button
            type="button"
            className="gd-sa-command-trigger"
            aria-label="Open command palette"
            onClick={() => setCommandOpen(true)}
          >
            <Search size={16} aria-hidden="true" />
            <span>Search pages, orders, people…</span>
            <kbd>⌘ K</kbd>
          </button>
          <DateRangePicker />
          <div className="gd-topbar-actions">
            <button
              type="button"
              className="gd-icon-btn gd-desktop-only"
              aria-label="Refresh workspace"
              onClick={() => void refresh()}
            >
              <RefreshCw size={17} />
            </button>
            <button
              type="button"
              className="gd-icon-btn gd-bell"
              aria-label={`Notifications, ${unread} unread`}
              onClick={() => setNotificationsOpen(true)}
            >
              <Bell size={19} />
              {unread > 0 && <b>{unread}</b>}
            </button>
            <button
              type="button"
              className="gd-icon-btn gd-desktop-only"
              aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
              aria-pressed={dark}
              onClick={toggleDark}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <div className="gd-sa-profile-wrap" ref={profileRef}>
              <button
                type="button"
                className="gd-top-user"
                aria-haspopup="menu"
                aria-expanded={profileOpen}
                onClick={() => setProfileOpen(!profileOpen)}
              >
                <span className="gd-avatar">{userInitials}</span>
                <div>
                  <strong>{data.account.name}</strong>
                  <small>Super Admin</small>
                </div>
                <ChevronDown size={15} aria-hidden="true" />
              </button>
              {profileOpen && (
                <div className="gd-sa-profile-menu" role="menu">
                  <Link role="menuitem" to="/dashboard/profile" onClick={() => setProfileOpen(false)}>
                    <UserRound size={15} aria-hidden="true" />
                    Your profile
                  </Link>
                  <Link role="menuitem" to="/dashboard/settings" onClick={() => setProfileOpen(false)}>
                    <Command size={15} aria-hidden="true" />
                    Workspace settings
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      toggleDark();
                      setProfileOpen(false);
                    }}
                  >
                    {dark ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
                    {dark ? "Light theme" : "Dark theme"}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false);
                      void refresh();
                    }}
                  >
                    <RefreshCw size={15} aria-hidden="true" />
                    Refresh data
                  </button>
                  <div className="gd-sa-menu-divider" role="separator" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={async () => {
                      await account.signOut();
                      void navigate({ to: "/login" });
                    }}
                  >
                    <LogOut size={15} aria-hidden="true" />
                    Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main id="sa-main-content" tabIndex={-1} className="gd-content" key={location.pathname}>
          {children}
        </main>
        <footer className="gd-disclosure">
          Super Admin demo workspace · all records are labelled demo data · no live provider actions
        </footer>
      </div>

      <nav className="gd-bottom-nav" aria-label="Dashboard tabs">
        {bottomItems("super_admin").map((item) => {
          const active = isActive(item.path);
          return (
            <Link
              key={item.path}
              to={item.path as never}
              activeOptions={{ exact: true }}
              activeProps={{}}
              aria-current={active ? "page" : undefined}
              className={active ? "active" : ""}
            >
              <item.icon size={20} aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onSelect={go}
        data={data}
        items={items}
      />

      {notificationsOpen && (
        <DetailDrawer
          title="Notifications"
          eyebrow="SUPER ADMIN INBOX"
          onClose={() => setNotificationsOpen(false)}
          footer={
            <button
              type="button"
              className="gd-secondary gd-full"
              onClick={() => mutation.mutate({ resource: "notifications", action: "update" })}
            >
              Mark all read
            </button>
          }
        >
          <div className="gd-sa-page-stack">
            {data.notifications.map((notification) => (
              <div
                className={`gd-sa-attention-row ${notification.read ? "" : "gd-unread"}`}
                key={notification.id}
              >
                <Bell size={17} aria-hidden="true" />
                <div>
                  <strong>{notification.title}</strong>
                  <small>{notification.body}</small>
                  <small>
                    <RelativeTime date={notification.date} /> · Demo data
                  </small>
                </div>
              </div>
            ))}
            {!data.notifications.length && <p>No notifications yet.</p>}
            <Link
              className="gd-secondary gd-full"
              to="/dashboard/notifications"
              onClick={() => setNotificationsOpen(false)}
            >
              Open notification centre
            </Link>
          </div>
        </DetailDrawer>
      )}
      <Toaster position="top-center" richColors />
    </div>
  );
}
