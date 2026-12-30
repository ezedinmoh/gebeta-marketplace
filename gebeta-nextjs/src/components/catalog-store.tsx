import { createContext, useContext, type ReactNode } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { marketplaceQuery } from "@/lib/marketplace-query";
import type { Product, Vendor } from "@/lib/catalog";
const Context = createContext<{ products: Product[]; vendors: Vendor[] } | null>(null);
export function CatalogProvider({ children }: { children: ReactNode }) {
  const { data } = useSuspenseQuery(marketplaceQuery());
  return <Context.Provider value={data}>{children}</Context.Provider>;
}
export function useCatalog() {
  const c = useContext(Context);
  if (!c) throw new Error("CatalogProvider missing");
  return { ...c, getVendor: (id: string) => c.vendors.find((v) => v.id === id) };
}
