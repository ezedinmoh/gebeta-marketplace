"use client";
import { useMemo, useState } from "react";
import { Link } from "@/lib/navigation";
import { ArrowRight, Bike, Check, CheckCircle2, Download, GripVertical, MapPin, MoreHorizontal, Pause, Plus, Printer, ShieldCheck, ShoppingBag, Star, Store, UserPlus, Users, XCircle } from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import { orderNumber } from "@/lib/order-status";
import type { Order, OrderStatus, SellerApplication } from "@/services/types";
import type { Product, Vendor } from "@/lib/catalog";
import { roleLabels } from "@/services/dashboard/policy";
import { useDashboardMutation } from "../hooks";
import { Badge, DemoBadge, Empty, OrderBadge } from "../shared";
import { DataTable } from "./data-table";
import { ConfirmDialog, DetailDrawer, MetricCard, PageHeader, RelativeTime, SectionPanel, Status } from "./ui";
import { DetailList, FormDrawer, SearchToolbar, dateLabel, initials, money, orderTotal, type SuperAdminPageProps } from "./page-utils";

import { SuperAdminOrdersPage } from "./orders-page";
import { SuperAdminBusinessesPage } from "./businesses-page";
import { SuperAdminCatalogPage } from "./catalog-page";
import { SuperAdminCustomersPage } from "./customers-page";
export {
  SuperAdminOrdersPage as OrdersPage,
  SuperAdminBusinessesPage as BusinessesPage,
  SuperAdminCatalogPage as ProductsPage,
  SuperAdminCustomersPage as CustomersPage,
};
const matches = (q: string, ...values: Array<string | undefined>) => values.join(" ").toLowerCase().includes(q.toLowerCase());

import { SuperAdminDeliveryPage } from "./delivery-page";
import { SuperAdminTeamPage } from "./team-page";
export { SuperAdminDeliveryPage as DeliveryPage, SuperAdminTeamPage as TeamPage };
