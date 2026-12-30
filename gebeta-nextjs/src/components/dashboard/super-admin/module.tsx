import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { dashboardQuery } from "@/services/dashboard/repository";
import type { Resource } from "@/services/dashboard/types";
import { SuperAdminOverview } from "./overview";
import { OrdersPage, BusinessesPage, ProductsPage, CustomersPage, DeliveryPage, TeamPage } from "./operations-pages";
import { FinancePage, PromotionsPage, SupportPage, ReportsPage, ActivityPage, NotificationsPage, SettingsPage } from "./finance-growth-pages";
import { RolesPage, CategoriesPage, ReviewsPage, RidersPage, PayoutsPage, DisputesPage, CampaignsPage, BannersPage, IntegrationsPage, HealthPage } from "./platform-pages";
import type { SuperAdminPageProps } from "./page-utils";

export function SuperAdminModule({ resource, section }: { resource: Resource; section?: string }) {
  const { data } = useSuspenseQuery(dashboardQuery(resource));
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const props: SuperAdminPageProps = { data, q, setQ, status, setStatus, ...(section ? { section } : {}) };
  switch (resource) {
    case "dashboard": return <SuperAdminOverview />;
    case "orders": return <OrdersPage {...props} />;
    case "businesses": return <BusinessesPage {...props} />;
    case "products": return <ProductsPage {...props} />;
    case "customers": return <CustomersPage {...props} />;
    case "delivery": return <DeliveryPage {...props} />;
    case "team": return <TeamPage {...props} />;
    case "finance": return <FinancePage {...props} />;
    case "promotions": return <PromotionsPage {...props} />;
    case "support": return <SupportPage {...props} />;
    case "reports": return <ReportsPage {...props} />;
    case "activity": return <ActivityPage {...props} />;
    case "notifications": return <NotificationsPage {...props} />;
    case "settings": return <SettingsPage {...props} />;
    case "roles": return <RolesPage {...props} />;
    case "categories": return <CategoriesPage {...props} />;
    case "reviews": return <ReviewsPage {...props} />;
    case "riders": return <RidersPage {...props} />;
    case "payouts": return <PayoutsPage {...props} />;
    case "disputes": return <DisputesPage {...props} />;
    case "campaigns": return <CampaignsPage {...props} />;
    case "banners": return <BannersPage {...props} />;
    case "integrations": return <IntegrationsPage {...props} />;
    case "health": return <HealthPage {...props} />;
    default: return <SuperAdminOverview />;
  }
}
