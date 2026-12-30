"use client";

import { useSearch } from "@/lib/navigation";
import { ProfileTransactions } from "@/components/profile-spending";

export default function Page() {
  const s = useSearch();
  const filter = typeof s["filter"] === "string" ? s["filter"] : "";
  return <ProfileTransactions filter={filter} />;
}
