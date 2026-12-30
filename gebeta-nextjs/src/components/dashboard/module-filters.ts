import type { DashboardData } from "@/services/dashboard/repository";
import type { Resource } from "@/services/dashboard/types";

const labels: Record<string, string> = {
  all: "All",
  placed: "New",
  accepted: "Preparing",
  ready: "Ready",
  picked_up: "On the way",
  delivered: "Delivered",
  cancelled: "Cancelled",
  active: "Active",
  pending: "Pending",
  suspended: "Suspended",
  available: "Available",
  hidden: "Hidden",
  open: "Open",
  resolved: "Resolved",
  paid: "Paid",
  requested: "Requested",
};

export function choicesFor(resource: Resource | "more"): string[] {
  if (resource === "history") return ["all", "delivered"];
  if (resource === "orders" || resource === "deliveries") {
    return ["all", "placed", "accepted", "ready", "picked_up", "delivered", "cancelled"];
  }
  if (resource === "businesses" || resource === "customers" || resource === "team") {
    return ["all", "active", "pending", "suspended"];
  }
  if (resource === "products") return ["all", "available", "hidden"];
  if (resource === "support") return ["all", "open", "resolved"];
  return ["all", "active", "pending", "paid", "requested"];
}

export function statusLabel(value: string): string {
  return (
    labels[value] ?? value.replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase())
  );
}

function countByChoice(choice: string, records: string[]): number {
  return choice === "all" ? records.length : records.filter((status) => status === choice).length;
}

export function choiceCounts(
  resource: Resource | "more",
  data: DashboardData,
): Record<string, number> {
  const choices = choicesFor(resource);

  let statuses: string[] = [];
  if (resource === "orders" || resource === "deliveries" || resource === "history") {
    statuses = data.orders
      .filter((order) => resource !== "history" || order.status === "delivered")
      .map((order) => order.status);
  } else if (resource === "businesses") {
    statuses = data.vendors.map((vendor) => vendor.status ?? "active");
  } else if (resource === "products") {
    statuses = data.products.map((product) => (product.available ? "available" : "hidden"));
  } else if (resource === "customers" || resource === "team") {
    statuses = data.accounts
      .filter((account) =>
        resource === "customers"
          ? account.roles.includes("customer")
          : account.roles.some((role) => role !== "customer"),
      )
      .map((account) => account.status ?? "active");
  } else if (resource === "support") {
    statuses = data.supportTickets.map((ticket) => ticket.status);
  }

  return Object.fromEntries(choices.map((choice) => [choice, countByChoice(choice, statuses)]));
}
