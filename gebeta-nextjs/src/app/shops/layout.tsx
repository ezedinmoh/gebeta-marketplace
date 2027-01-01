import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Local Stores & Restaurants in Addis Ababa",
  description:
    "Discover independent kitchens, cafes, bakeries, and fresh-press juice bars delivering across Addis Ababa on Gebeta Food Marketplace.",
  alternates: { canonical: "/shops" },
  openGraph: {
    title: "Local Stores & Restaurants | Gebeta",
    description:
      "Shop multiple local Addis Ababa restaurants, cafes, and stores in one unified Gebeta order.",
    url: "/shops",
  },
};

export default function ShopsLayout({ children }: { children: ReactNode }) {
  return children;
}
