"use client";

import { useSearch } from "@/lib/navigation";
import { TrackAnyOrder } from "@/components/order-tracking";

export default function Page() {
  const s = useSearch();
  const code = typeof s["id"] === "string" && s["id"].trim() ? s["id"].trim().slice(0, 40) : "";
  return <TrackAnyOrder code={code} />;
}
