import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Sell on Gebeta — Partner With Us",
  description:
    "List your restaurant, cafe, bakery, or grocery store on Gebeta Food Marketplace and reach more customers across Addis Ababa.",
  alternates: { canonical: "/sell" },
  openGraph: {
    title: "Sell on Gebeta — Partner With Us",
    description:
      "Join Gebeta's online food and drinks marketplace in Addis Ababa.",
    url: "/sell",
  },
};

export default function SellLayout({ children }: { children: ReactNode }) {
  return children;
}
