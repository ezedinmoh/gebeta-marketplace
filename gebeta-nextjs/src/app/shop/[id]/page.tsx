"use client";

import { useQuery } from "@tanstack/react-query";
import { useParams, Link } from "@/lib/navigation";
import { ShopPage } from "@/components/shops-page";
import { marketplaceQuery } from "@/lib/marketplace-query";

export default function Page() {
  const { id } = useParams<{ id: string }>();
  const { data } = useQuery(marketplaceQuery());
  const vendor = data?.vendors.find((v) => v.id === id);
  if (!data) return null;
  if (!vendor) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-semibold text-foreground">Shop not found</h1>
          <div className="mt-6">
            <Link to="/shops" className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
              Browse shops
            </Link>
          </div>
        </div>
      </div>
    );
  }
  return <ShopPage vendor={vendor} />;
}
