"use client";
import { useMemo, useState } from "react";
import { Link } from "@/lib/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BadgePercent,
  CheckCircle2,
  Image as ImageIcon,
  LayoutTemplate,
  Megaphone,
  Radio,
  RefreshCw,
} from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import {
  computeGrowthOverview,
  getEffectiveHomeSections,
} from "@/services/dashboard/growth-rules";
import { useDashboardRefresh } from "../hooks";
import { GrowthBannersTab } from "./growth-banners-tab";
import { GrowthCampaignsTab } from "./growth-campaigns-tab";
import { GrowthPromotionsTab } from "./growth-promotions-tab";
import type { SuperAdminPageProps } from "./page-utils";
import { InlineNotice, LoadingButton, MetricCard, PageHeader, SectionPanel, Status } from "./ui";

type GrowthTab = "overview" | "promotions" | "campaigns" | "banners";

export function SuperAdminGrowthPage({
  data,
  initialTab = "overview",
}: SuperAdminPageProps & { initialTab?: GrowthTab }) {
  const refresh = useDashboardRefresh();
  const [nowMs] = useState(() => Date.now());
  const [activeTab, setActiveTab] = useState<GrowthTab>(initialTab);

  const overview = useMemo(
    () =>
      computeGrowthOverview({
        promotions: data.promotions,
        campaigns: data.superAdmin?.campaigns ?? [],
        broadcasts: data.superAdmin?.broadcasts ?? [],
        banners: data.superAdmin?.banners ?? [],
        homeSections: getEffectiveHomeSections(data.superAdmin?.homeSections),
        coupons: data.superAdmin?.coupons ?? [],
        orders: data.orders,
        nowMs,
      }),
    [data, nowMs],
  );

  return (
    <div className="gd-sa-page-stack">
      <PageHeader
        title="Growth"
        description="Manage promotions, targeted campaigns & broadcasts, banners, and Flutter home screen content from one unified workspace (Demo)."
        actions={
          <LoadingButton className="gd-secondary" pending={refresh.isPending} onClick={() => refresh.mutate()}>
            <RefreshCw size={14} /> Refresh
          </LoadingButton>
        }
      />

      <div className="gd-sa-tabs" role="tablist" aria-label="Growth sections">
        <button className={activeTab === "overview" ? "active" : ""} onClick={() => setActiveTab("overview")}>
          Overview
        </button>
        <Link to="/dashboard/promotions" activeOptions={{ exact: true }} activeProps={{}} className={activeTab === "promotions" ? "active" : ""} onClick={() => setActiveTab("promotions")}>
          Promotions
        </Link>
        <Link to="/dashboard/campaigns" activeOptions={{ exact: true }} activeProps={{}} className={activeTab === "campaigns" ? "active" : ""} onClick={() => setActiveTab("campaigns")}>
          Campaigns & Broadcasts
        </Link>
        <Link to="/dashboard/banners" activeOptions={{ exact: true }} activeProps={{}} className={activeTab === "banners" ? "active" : ""} onClick={() => setActiveTab("banners")}>
          Banners & Home Contents
        </Link>
      </div>

      {activeTab === "overview" && (
        <div className="gd-sa-page-stack">
          <InlineNotice tone="info" title="Confirmed Growth operating model">
            Admin-managed promotions (platform & business funded, strictly one offer per order), Push & Email campaigns/broadcasts reusing Customers segments, and Admin-managed banners with manual + automatic home screen sections.
          </InlineNotice>

          <div className="gd-sa-grid-4">
            <MetricCard label="Active promotions" value={overview.kpis.activePromotions} icon={BadgePercent} tone="green" detail={`${overview.kpis.totalPromotions} total · ${overview.kpis.scheduledPromotions} scheduled`} />
            <MetricCard label="Coupon redemptions" value={overview.kpis.totalRedemptions} icon={CheckCircle2} tone="plum" detail={`${formatPrice(overview.kpis.estimatedDiscountValue)} order discounts`} />
            <MetricCard label="Active campaigns" value={overview.kpis.activeCampaigns} icon={Megaphone} tone="blue" detail={`${overview.kpis.broadcastsSent} broadcast(s) sent (demo)`} />
            <MetricCard label="Published banners" value={overview.kpis.publishedBanners} icon={ImageIcon} tone="orange" detail={`${overview.kpis.visibleHomeSections} visible home sections`} />
          </div>

          <div className="gd-sa-grid-2">
            <SectionPanel title="Growth attention center" description="Issues requiring marketing or content review.">
              <div className="gd-sa-attention">
                {overview.attention.length ? (
                  overview.attention.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="gd-sa-attention-row"
                      style={{ textAlign: "left", width: "100%", background: "transparent", border: "none", cursor: "pointer" }}
                      onClick={() => setActiveTab(item.tab)}
                    >
                      <AlertTriangle size={16} />
                      <div style={{ flex: 1 }}>
                        <strong>{item.title}</strong>
                        <small>{item.detail}</small>
                      </div>
                      <Status value={item.severity} />
                    </button>
                  ))
                ) : (
                  <div className="gd-sa-attention-row">
                    <CheckCircle2 size={16} />
                    <div>
                      <strong>All clear</strong>
                      <small>No banner overlaps or promotion limit alerts right now.</small>
                    </div>
                  </div>
                )}
              </div>
            </SectionPanel>

            <SectionPanel title="Quick access">
              <div className="gd-sa-attention">
                <button type="button" className="gd-sa-attention-row" style={{ textAlign: "left", width: "100%", background: "transparent", border: "none", cursor: "pointer" }} onClick={() => setActiveTab("promotions")}>
                  <BadgePercent size={16} />
                  <div style={{ flex: 1 }}><strong>Promotions & Coupons</strong><small>5-step wizard, batch coupon codes & attribution</small></div>
                  <ArrowRight size={15} />
                </button>
                <button type="button" className="gd-sa-attention-row" style={{ textAlign: "left", width: "100%", background: "transparent", border: "none", cursor: "pointer" }} onClick={() => setActiveTab("campaigns")}>
                  <Radio size={16} />
                  <div style={{ flex: 1 }}><strong>Campaigns & Broadcasts</strong><small>Push & Email with opt-out safeguards</small></div>
                  <ArrowRight size={15} />
                </button>
                <button type="button" className="gd-sa-attention-row" style={{ textAlign: "left", width: "100%", background: "transparent", border: "none", cursor: "pointer" }} onClick={() => setActiveTab("banners")}>
                  <LayoutTemplate size={16} />
                  <div style={{ flex: 1 }}><strong>Banners & Home Preview</strong><small>Reorder sections & preview Flutter home layout</small></div>
                  <ArrowRight size={15} />
                </button>
              </div>
            </SectionPanel>
          </div>
        </div>
      )}

      {activeTab === "promotions" && (
        <GrowthPromotionsTab data={data} overview={overview} nowMs={nowMs} />
      )}

      {activeTab === "campaigns" && (
        <GrowthCampaignsTab data={data} nowMs={nowMs} />
      )}

      {activeTab === "banners" && (
        <GrowthBannersTab data={data} nowMs={nowMs} />
      )}
    </div>
  );
}

export function GrowthPromotionsEntry(props: SuperAdminPageProps) {
  return <SuperAdminGrowthPage {...props} initialTab="promotions" />;
}

export function GrowthCampaignsEntry(props: SuperAdminPageProps) {
  return <SuperAdminGrowthPage {...props} initialTab="campaigns" />;
}

export function GrowthBannersEntry(props: SuperAdminPageProps) {
  return <SuperAdminGrowthPage {...props} initialTab="banners" />;
}
