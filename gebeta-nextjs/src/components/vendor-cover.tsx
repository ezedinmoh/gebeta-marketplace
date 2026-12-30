import { Coffee, Pizza, Croissant, Utensils } from "lucide-react";
import type { Vendor } from "@/lib/catalog";
import { SafeImage } from "./safe-image";
export function VendorCover({ vendor, eager = false }: { vendor: Vendor; eager?: boolean }) {
  return vendor.cover ? <SafeImage className="vendor-cover-photo" src={vendor.cover} alt={`${vendor.name} storefront and food`} width={1200} height={600} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"} /> : <div className="vendor-food-pattern" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <span key={i}>{i % 4 === 0 ? <Coffee/> : i % 4 === 1 ? <Pizza/> : i % 4 === 2 ? <Croissant/> : <Utensils/>}</span>)}</div>;
}
