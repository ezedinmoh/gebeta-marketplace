import { queryOptions } from "@tanstack/react-query";
import { getMarketplace } from "@/services/marketplace-service";

export const marketplaceQuery = () => queryOptions({
  queryKey: ["marketplace"],
  queryFn: getMarketplace,
  staleTime: 30_000,
});
