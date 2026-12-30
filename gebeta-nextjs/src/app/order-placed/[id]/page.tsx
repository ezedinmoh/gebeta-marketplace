"use client";

import { useParams } from "@/lib/navigation";
import { OrderPlaced } from "@/components/order-placed";

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <OrderPlaced id={id} />;
}
