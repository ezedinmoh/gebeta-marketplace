"use client";

import { useSearch } from "@/lib/navigation";
import { OrderHistory } from "@/components/order-tracking";
import { historyFilters, type HistoryFilter } from "@/lib/order-status";

export default function Page() {
  const search = useSearch();
  const filter = (historyFilters.find((item) => item === search["filter"]) ?? "all") as HistoryFilter;
  return <OrderHistory filter={filter} />;
}
