"use client";

import { useSearch } from "@/lib/navigation";
import { ProfileOrders } from "@/components/profile-orders";
import { historyFilters, type HistoryFilter } from "@/lib/order-status";

export default function Page() {
  const s = useSearch();
  const filter = (historyFilters.find((value) => value === s["filter"]) ?? "all") as HistoryFilter;
  const q = typeof s["q"] === "string" ? s["q"] : "";
  return <ProfileOrders filter={filter} q={q} />;
}
