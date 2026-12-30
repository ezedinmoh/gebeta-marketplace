"use client";

import { useParams } from "@/lib/navigation";
import { OrderDetails } from "@/components/order-tracking";

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <OrderDetails id={id} />;
}
