import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Browse Food, Drinks & Menu",
  description:
    "Explore Ethiopian food, burgers, pizza, fresh juices, coffee, smoothies, pastries, and fasting meals from local Addis Ababa stores on Gebeta.",
  alternates: { canonical: "/menu" },
  openGraph: {
    title: "Browse Food, Drinks & Menu | Gebeta",
    description:
      "Order food, coffee, juices, and groceries online from local Addis Ababa stores on Gebeta.",
    url: "/menu",
  },
};

export default function MenuLayout({ children }: { children: ReactNode }) {
  return children;
}
