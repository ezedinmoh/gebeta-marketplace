"use client";

import { useParams } from "@/lib/navigation";
import { LiveTracking } from "@/components/order-tracking";

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <LiveTracking id={id} />;
}
