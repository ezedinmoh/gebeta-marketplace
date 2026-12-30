"use client";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@/lib/navigation";
import { useState } from "react";
import { ChevronRight, Plus, RefreshCw, Search, SlidersHorizontal } from "lucide-react";
import { dashboardQuery } from "@/services/dashboard/repository";
import type { Resource, StaffRole } from "@/services/dashboard/types";
import type { DashboardData } from "@/services/dashboard/repository";
import { can, roleLabels } from "@/services/dashboard/policy";
import { modules, visibleModules } from "./config";
import { DemoBadge } from "./shared";
import { useDashboardRefresh } from "./hooks";
import { ActionForm, FilterSheet } from "./forms";
import { SettingsPage } from "./settings";
import { LogoutButton } from "./shell";
import { DeliveryBoard } from "./delivery";
import { OrdersResource } from "./module-orders";
import { BusinessesResource, PeopleResource, ProductsResource } from "./module-catalog";
import {
  ActivityResource,
  FinanceResource,
  NotificationsResource,
  PromotionsResource,
  SupportResource,
} from "./module-operations";
import { ReportsResource } from "./module-reports";
import { choiceCounts, choicesFor, statusLabel } from "./module-filters";
import { SuperAdminModule } from "./super-admin/module";
import { SuperAdminMorePage } from "./super-admin/more-page";
import { BusinessOwnerBusinessPage } from "./business-owner-business-page";
import { BusinessOwnerOrdersPage } from "./business-owner-orders-page";
import { BusinessOwnerProductsPage } from "./business-owner-products-page";
import { BusinessOwnerFinancePage } from "./business-owner-finance-page";
import { BusinessOwnerPromotionsPage } from "./business-owner-promotions-page";
import { BusinessOwnerReportsPage } from "./business-owner-reports-page";
import { RiderDeliveriesPage } from "./rider-deliveries-page";
import { RiderSettingsPage } from "./rider-settings-page";

type FormKind = "products" | "promotions" | "support";

export function ModulePage({
  resource,
  section,
}: {
  resource: Resource | "more";
  section?: string;
}) {
  const res = resource === "more" ? "dashboard" : resource;
  const { data } = useSuspenseQuery(dashboardQuery(res));
  const role = data.role!;
  if (role === "super_admin" && resource === "more") {
    return <SuperAdminMorePage data={data} />;
  }
  if (role === "super_admin" && resource !== "profile") {
    return <SuperAdminModule resource={res} {...(section ? { section } : {})} />;
  }
  if (role === "seller" && resource === "businesses") {
    return <BusinessOwnerBusinessPage data={data} />;
  }
  if (role === "seller" && resource === "orders") {
    return <BusinessOwnerOrdersPage data={data} />;
  }
  if (role === "seller" && resource === "products") {
    return <BusinessOwnerProductsPage data={data} />;
  }
  if (role === "seller" && resource === "finance") {
    return <BusinessOwnerFinancePage data={data} {...(section ? { section } : {})} />;
  }
  if (role === "seller" && resource === "promotions") {
    return <BusinessOwnerPromotionsPage data={data} />;
  }
  if (role === "seller" && resource === "reports") {
    return <BusinessOwnerReportsPage data={data} />;
  }
  if (role === "delivery" && resource === "deliveries") {
    return <RiderDeliveriesPage data={data} />;
  }
  if (role === "delivery" && (resource === "settings" || resource === "profile")) {
    return <RiderSettingsPage data={data} />;
  }
  const module = modules.find((item) => item.id === resource);
  const search = useSearch({ strict: false });
  const navigate = useNavigate();
  const q = search.q ?? "";
  const status = search.status ?? "all";
  const tab = search.tab ?? section ?? "payments";
  const refresh = useDashboardRefresh();
  const [form, setForm] = useState<FormKind | null>(null);
  const [filters, setFilters] = useState(false);
  const choices = choicesFor(resource);
  const counts = choiceCounts(resource, data);

  function setSearch(next: { q?: string; status?: string; tab?: string }) {
    void navigate({ to: ".", search: { q, status, tab, ...next } });
  }

  const match = (...values: Array<string | undefined>) =>
    values.join(" ").toLowerCase().includes(q.toLowerCase());
  const matchesStatus = (value: string) => status === "all" || value === status;
  const common = { data, role, q, status, match, matchesStatus };

  if (resource === "more") return <MorePage data={data} role={role} />;
  if (resource === "settings" || resource === "profile") {
    return (
      <SettingsPage
        data={data}
        profile={resource === "profile"}
        {...(section ? { section } : {})}
      />
    );
  }

  const add: FormKind | null =
    resource === "products" && can(role, "create", "products")
      ? "products"
      : resource === "promotions" && can(role, "create", "promotions")
        ? "promotions"
        : resource === "support" && can(role, "create", "support")
          ? "support"
          : null;

  return (
    <>
      <div className="gd-page-heading">
        <div>
          <span className="gd-eyebrow">{roleLabels[role].toUpperCase()} WORKSPACE</span>
          <h1>
            {section === "applications" ? "Business applications" : (module?.label ?? resource)}
          </h1>
          <p>{module?.description} · scoped to your role</p>
        </div>
        <div className="gd-heading-tools">
          <DemoBadge />
          {add && (
            <button className="gd-primary" onClick={() => setForm(add)}>
              <Plus size={16} />
              {add === "products"
                ? "Add product"
                : add === "promotions"
                  ? "Create offer"
                  : "New ticket"}
            </button>
          )}
        </div>
      </div>
      {resource === "reports" || resource === "performance" ? (
        <ReportsResource {...common} />
      ) : (
        <>
          <div className="gd-search-row">
            <div>
              <Search size={18} />
              <input
                aria-label={`Search ${module?.label ?? resource}`}
                placeholder={`Search ${module?.label.toLowerCase() ?? resource}…`}
                value={q}
                onChange={(event) => setSearch({ q: event.target.value })}
              />
            </div>
            <button
              className="gd-secondary gd-filter-button"
              aria-label="Open filters"
              onClick={() => setFilters(true)}
            >
              <SlidersHorizontal size={18} />
              <span>Filters</span>
            </button>
            <button
              className="gd-secondary"
              aria-label="Refresh records"
              disabled={refresh.isPending}
              onClick={() => refresh.mutate()}
            >
              <RefreshCw className={refresh.isPending ? "gd-spin" : ""} size={17} />
            </button>
          </div>
          {[
            "orders",
            "businesses",
            "products",
            "customers",
            "team",
            "support",
            "deliveries",
            "history",
          ].includes(resource) && (
            <div className="gd-filter-chips" aria-label="Filter by status">
              {choices.map((choice) => (
                <button
                  key={choice}
                  aria-pressed={status === choice}
                  onClick={() => setSearch({ status: choice })}
                >
                  {statusLabel(choice)}
                  <span>{counts[choice] ?? 0}</span>
                </button>
              ))}
            </div>
          )}
          {(resource === "orders" || resource === "deliveries" || resource === "history") && (
            <OrdersResource key={`${resource}-${q}-${status}`} {...common} resource={resource} />
          )}
          {resource === "businesses" && (
            <BusinessesResource {...common} {...(section ? { section } : {})} />
          )}
          {resource === "products" && <ProductsResource {...common} />}
          {(resource === "customers" || resource === "team") && (
            <PeopleResource {...common} resource={resource} />
          )}
          {resource === "delivery" && (
            <DeliveryBoard data={data} q={q} {...(section ? { section } : {})} />
          )}
          {(resource === "finance" || resource === "earnings") && (
            <FinanceResource
              key={`${resource}-${tab}-${q}`}
              {...common}
              resource={resource}
              tab={tab}
              onTabChange={(nextTab) => setSearch({ tab: nextTab })}
            />
          )}
          {resource === "promotions" && <PromotionsResource {...common} />}
          {resource === "support" && <SupportResource {...common} />}
          {resource === "notifications" && <NotificationsResource {...common} />}
          {resource === "activity" && <ActivityResource {...common} />}
        </>
      )}
      {form && <ActionForm kind={form} data={data} onClose={() => setForm(null)} />}
      {filters && (
        <FilterSheet
          value={status}
          choices={choices}
          counts={counts}
          onChange={(nextStatus) => setSearch({ status: nextStatus })}
          onClose={() => setFilters(false)}
        />
      )}
    </>
  );
}

function MorePage({ data, role }: { data: DashboardData; role: StaffRole }) {
  return (
    <>
      <div className="gd-page-heading">
        <h1>More</h1>
        <DemoBadge />
      </div>
      <Link className="gd-profile-card" to="/dashboard/profile">
        <span className="gd-avatar">
          {data.account.name
            .split(" ")
            .map((name) => name[0])
            .slice(0, 2)
            .join("")}
        </span>
        <div>
          <strong>{data.account.name}</strong>
          <small>{roleLabels[role]}</small>
        </div>
        <ChevronRight />
      </Link>
      <div className="gd-more-list">
        {visibleModules(role)
          .filter((module) => !["dashboard", "profile"].includes(module.id))
          .map((module, index) => (
            <Link to={module.path as never} key={module.id}>
              <span className={`gd-family-${["plum", "green", "orange", "blue"][index % 4]}`}>
                <module.icon size={22} />
              </span>
              <div>
                <strong>{module.label}</strong>
                <small>{module.description}</small>
              </div>
              <ChevronRight size={18} />
            </Link>
          ))}
      </div>
      <LogoutButton />
    </>
  );
}
