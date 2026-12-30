import {
  LayoutDashboard,
  Store,
  ShoppingBag,
  UtensilsCrossed,
  Users,
  Bike,
  Wallet,
  UserCog,
  Megaphone,
  Headphones,
  ChartNoAxesCombined,
  Bell,
  Activity,
  Settings,
  UserRound,
  History,
  TrendingUp,
  Ellipsis,
  Tags,
  Star,
  UsersRound,
  Landmark,
  RotateCcw,
  Radio,
  Image,
  Plug,
  HeartPulse,
  KeyRound,
} from "lucide-react";
import type { Resource, StaffRole } from "@/services/dashboard/types";
import { can } from "@/services/dashboard/policy";
export const modules = [
  {
    id: "dashboard",
    label: "Overview",
    path: "/dashboard",
    icon: LayoutDashboard,
    description: "Your platform at a glance",
  },
  {
    id: "businesses",
    label: "Businesses",
    path: "/dashboard/businesses",
    icon: Store,
    description: "Partners, shops and applications",
  },
  {
    id: "orders",
    label: "Orders",
    path: "/dashboard/orders",
    icon: ShoppingBag,
    description: "Track and manage every order",
  },
  {
    id: "products",
    label: "Products & Menu",
    path: "/dashboard/products",
    icon: UtensilsCrossed,
    description: "Manage products and availability",
  },
  {
    id: "customers",
    label: "Customers",
    path: "/dashboard/customers",
    icon: Users,
    description: "Customer accounts and order history",
  },
  {
    id: "delivery",
    label: "Delivery",
    path: "/dashboard/delivery",
    icon: Bike,
    description: "Dispatch, riders and pickup coordination",
  },
  {
    id: "finance",
    label: "Finance & Payments",
    path: "/dashboard/finance",
    icon: Wallet,
    description: "Payments, refunds and settlements",
  },
  {
    id: "team",
    label: "Team & Users",
    path: "/dashboard/team",
    icon: UserCog,
    description: "People, roles and access",
  },
  {
    id: "promotions",
    label: "Promotions",
    path: "/dashboard/promotions",
    icon: Megaphone,
    description: "Offers that bring customers back",
  },
  {
    id: "support",
    label: "Help & Support",
    path: "/dashboard/support",
    icon: Headphones,
    description: "Customer conversations and requests",
  },
  {
    id: "reports",
    label: "Reports & Analytics",
    path: "/dashboard/reports",
    icon: ChartNoAxesCombined,
    description: "Understand growth and performance",
  },
  {
    id: "notifications",
    label: "Notifications",
    path: "/dashboard/notifications",
    icon: Bell,
    description: "Your updates and important alerts",
  },
  {
    id: "activity",
    label: "Activity Log",
    path: "/dashboard/activity",
    icon: Activity,
    description: "A clear record of workspace changes",
  },
  {
    id: "settings",
    label: "Settings",
    path: "/dashboard/settings",
    icon: Settings,
    description: "Preferences and platform configuration",
  },
  {
    id: "roles",
    label: "Roles & Permissions",
    path: "/dashboard/roles",
    icon: KeyRound,
    description: "Control access across the platform",
  },
  {
    id: "categories",
    label: "Categories & Cuisines",
    path: "/dashboard/categories",
    icon: Tags,
    description: "Organise the marketplace taxonomy",
  },
  {
    id: "reviews",
    label: "Reviews & Ratings",
    path: "/dashboard/reviews",
    icon: Star,
    description: "Moderate feedback and public replies",
  },
  {
    id: "riders",
    label: "Riders",
    path: "/dashboard/riders",
    icon: UsersRound,
    description: "Rider directory and applications",
  },
  {
    id: "payouts",
    label: "Payouts & Commissions",
    path: "/dashboard/payouts",
    icon: Landmark,
    description: "Payout runs and commission ledger",
  },
  {
    id: "disputes",
    label: "Refunds & Disputes",
    path: "/dashboard/refunds",
    icon: RotateCcw,
    description: "Resolve customer and business cases",
  },
  {
    id: "campaigns",
    label: "Campaigns & Broadcasts",
    path: "/dashboard/campaigns",
    icon: Radio,
    description: "Compose segmented demo campaigns",
  },
  {
    id: "banners",
    label: "Banners & Home Content",
    path: "/dashboard/banners",
    icon: Image,
    description: "Curate marketplace home content",
  },
  {
    id: "integrations",
    label: "Integrations",
    path: "/dashboard/integrations",
    icon: Plug,
    description: "Review provider configuration",
  },
  {
    id: "health",
    label: "System Health",
    path: "/dashboard/system-health",
    icon: HeartPulse,
    description: "Monitor demo platform signals",
  },
  {
    id: "profile",
    label: "Profile",
    path: "/dashboard/profile",
    icon: UserRound,
    description: "Your account and availability",
  },
  {
    id: "deliveries",
    label: "My Deliveries",
    path: "/dashboard/deliveries",
    icon: Bike,
    description: "Your assignments and active jobs",
  },
  {
    id: "history",
    label: "Delivery History",
    path: "/dashboard/history",
    icon: History,
    description: "Your completed deliveries",
  },
  {
    id: "earnings",
    label: "Earnings",
    path: "/dashboard/earnings",
    icon: Wallet,
    description: "Your earnings by delivery",
  },
  {
    id: "performance",
    label: "Performance",
    path: "/dashboard/performance",
    icon: TrendingUp,
    description: "Your personal delivery performance",
  },
] as const;
const personalDeliveryModules: Resource[] = ["deliveries", "history", "earnings", "performance"];

export const visibleModules = (role: StaffRole) =>
  modules.filter(
    (module) =>
      can(role, "view", module.id) &&
      (role === "delivery" || !personalDeliveryModules.includes(module.id)),
  );
export function bottomItems(role: StaffRole) {
  const ids: Resource[] =
    role === "super_admin"
      ? ["dashboard", "businesses", "orders", "reports"]
      : role === "manager"
        ? ["dashboard", "orders", "delivery", "support"]
        : role === "seller"
          ? ["dashboard", "orders", "products", "finance"]
          : ["dashboard", "deliveries", "earnings", "profile"];
  const items = modules
    .filter((m) => ids.includes(m.id))
    .toSorted((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
    .map((m) => ({
      path: m.path,
      label:
        m.id === "dashboard"
          ? "Home"
          : m.id === "products"
            ? "Menu"
            : m.id === "finance"
              ? "Payments"
              : m.id === "reports"
                ? "Reports"
                : m.id === "support"
                  ? "Support"
                  : m.id === "deliveries"
                    ? "Deliveries"
                    : m.label,
      icon: m.icon,
    }));
  return role === "delivery"
    ? items
    : [...items, { path: "/dashboard/more" as const, label: "More", icon: Ellipsis }];
}

export const superAdminGroups: Array<{ label: string; ids: Resource[] }> = [
  { label: "Operations", ids: ["dashboard", "orders", "delivery", "support"] },
  { label: "Marketplace", ids: ["businesses", "products", "categories", "reviews"] },
  { label: "People", ids: ["customers", "riders", "team"] },
  { label: "Finance", ids: ["finance", "payouts", "disputes"] },
  { label: "Growth", ids: ["promotions", "campaigns", "banners"] },
  { label: "Insights", ids: ["reports", "activity"] },
  { label: "Platform", ids: ["settings", "roles", "integrations", "health"] },
];
