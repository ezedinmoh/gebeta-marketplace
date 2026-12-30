"use client";
import { Link } from "@/lib/navigation";
import { ChevronRight, LogOut, UserRound } from "lucide-react";
import { useAccount } from "@/components/account-store";
import { useNavigate } from "@/lib/navigation";
import type { DashboardData } from "@/services/dashboard/repository";
import { roleLabels } from "@/services/dashboard/policy";
import { modules, superAdminGroups } from "../config";
import { initials } from "./page-utils";
import { PageHeader, SectionPanel } from "./ui";

export function SuperAdminMorePage({ data }: { data: DashboardData }) {
  const account = useAccount();
  const navigate = useNavigate();

  return (
    <div className="gd-sa-page-stack">
      <PageHeader
        eyebrow="SUPER ADMIN MENU"
        title="More"
        description="Jump to any Super Admin module, finance area, or platform setting."
      />

      <Link className="gd-sa-more-profile" to="/dashboard/profile">
        <span className="gd-avatar">{initials(data.account.name)}</span>
        <div>
          <strong>{data.account.name}</strong>
          <small>{roleLabels.super_admin} · {data.account.email}</small>
        </div>
        <UserRound size={16} aria-hidden="true" />
        <ChevronRight size={16} aria-hidden="true" />
      </Link>

      {superAdminGroups.map((group) => {
        const groupModules = group.ids
          .map((id) => modules.find((item) => item.id === id))
          .filter((item): item is (typeof modules)[number] => Boolean(item));
        if (!groupModules.length) return null;
        return (
          <SectionPanel key={group.label} title={group.label}>
            <div className="gd-sa-more-grid">
              {group.label === "Finance" ? (
                <>
                  <MoreLink to="/dashboard/finance" label="Overview" description="GMV, commission and reconciliation" />
                  <MoreLink to="/dashboard/finance/payments" label="Payments" description="Recorded payments and receipts" />
                  <MoreLink to="/dashboard/payouts" label="Payouts" description="Payout runs and review queue" />
                  <MoreLink to="/dashboard/refunds" label="Refunds & Disputes" description="Resolve customer and business cases" />
                  <MoreLink to="/dashboard/finance/commissions" label="Commissions" description="Business-by-business ledger" />
                </>
              ) : (
                groupModules.map((module) => (
                  <Link
                    key={module.id}
                    to={module.path as never}
                    className="gd-sa-more-item"
                  >
                    <span className="gd-sa-more-icon">
                      <module.icon size={18} aria-hidden="true" />
                    </span>
                    <div>
                      <strong>{module.label}</strong>
                      <small>{module.description}</small>
                    </div>
                    <ChevronRight size={16} aria-hidden="true" />
                  </Link>
                ))
              )}
            </div>
          </SectionPanel>
        );
      })}

      <button
        type="button"
        className="gd-logout"
        onClick={async () => {
          await account.signOut();
          await navigate({ to: "/login" });
        }}
      >
        <LogOut size={18} aria-hidden="true" />
        Log out
      </button>
    </div>
  );
}

function MoreLink({
  to,
  label,
  description,
}: {
  to:
    | "/dashboard/finance"
    | "/dashboard/finance/payments"
    | "/dashboard/payouts"
    | "/dashboard/refunds"
    | "/dashboard/finance/commissions";
  label: string;
  description: string;
}) {
  const financeIcon = modules.find((item) => item.id === "finance")?.icon;
  const Icon = financeIcon;
  return (
    <Link to={to} activeOptions={{ exact: true }} activeProps={{}} className="gd-sa-more-item">
      <span className="gd-sa-more-icon">{Icon && <Icon size={18} aria-hidden="true" />}</span>
      <div>
        <strong>{label}</strong>
        <small>{description}</small>
      </div>
      <ChevronRight size={16} aria-hidden="true" />
    </Link>
  );
}
