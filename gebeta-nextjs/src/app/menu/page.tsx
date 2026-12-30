"use client";

import { z } from "zod";
import { MenuPage } from "@/components/menu-page";

const menuSearch = z.object({
  saved: z.string().optional(),
  q: z.string().optional(),
  category: z.string().optional(),
  collection: z.string().optional(),
  sort: z.string().optional(),
  view: z.string().optional(),
  max: z.coerce.number().optional(),
  rating: z.coerce.number().optional(),
  time: z.coerce.number().optional(),
  free: z.string().optional(),
  fasting: z.string().optional(),
  store: z.string().optional(),
});

export default function Page() {
  return <MenuPage />;
}
