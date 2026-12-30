import type { DashboardData } from "@/services/dashboard/repository";
import type { StaffRole } from "@/services/dashboard/types";

export type ResourceViewProps = {
  data: DashboardData;
  role: StaffRole;
  q: string;
  status: string;
  match: (...values: Array<string | undefined>) => boolean;
  matchesStatus: (status: string) => boolean;
};

export type OrderResource = "orders" | "deliveries" | "history";
