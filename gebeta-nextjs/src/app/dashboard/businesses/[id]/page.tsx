"use client";

import { useParams } from "next/navigation";
import { DetailPage } from "@/components/dashboard/detail";

export default function Page() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params?.id) ? (params.id[0] ?? "") : (params?.id ?? "");
  return <DetailPage resource="businesses" id={id} />;
}
