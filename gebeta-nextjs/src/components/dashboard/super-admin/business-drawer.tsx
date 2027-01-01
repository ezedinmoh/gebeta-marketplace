"use client";
import { useState } from "react";
import { Link } from "@/lib/navigation";
import { ArrowRight, CheckCircle2, Eye, ShieldCheck } from "lucide-react";
import type { Vendor } from "@/lib/catalog";
import { formatPrice } from "@/lib/catalog";
import { displayOrderNumber } from "@/lib/order-status";
import {
  computeBusinessFinancials,
  getAccountStatus,
  getBusinessOwnerSummary,
  getEffectiveLegalDocuments,
  getOperationalStatus,
  getStorefrontStatus,
  getVerificationStatus,
} from "@/services/dashboard/business-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import { OrderBadge } from "../shared";
import { DetailList, dateLabel, orderTotal } from "./page-utils";
import { DetailDrawer, EmptyState, SectionPanel, Status } from "./ui";

export function BusinessQuickDrawer({
  vendor,
  data,
  onClose,
  onEdit,
  onOwner,
  onStatus,
  onVerify,
  onPreview,
}: {
  vendor: Vendor;
  data: DashboardData;
  onClose: () => void;
  onEdit: () => void;
  onOwner: () => void;
  onStatus: () => void;
  onVerify: () => void;
  onPreview: () => void;
}) {
  const [tab, setTab] = useState<"summary" | "products" | "orders" | "docs">("summary");
  const orders = data.orders.filter((o) => o.shop_id === vendor.id);
  const products = data.products.filter((p) => p.vendorId === vendor.id);
  const owner = getBusinessOwnerSummary(vendor, data.accounts);
  const finance = computeBusinessFinancials(
    vendor,
    data.orders,
    data.payments,
    data.refunds,
    data.settlements,
    data.platformSettings?.commission ?? 10,
  );
  const docs = getEffectiveLegalDocuments(vendor);

  return (
    <DetailDrawer
      title={vendor.name}
      eyebrow={`BUSINESS · ${vendor.id}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onPreview}>
            <Eye size={14} aria-hidden="true" /> Preview
          </button>
          <Link className="gd-primary" to="/dashboard/businesses/$id" params={{ id: vendor.id }}>
            Open workspace <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </>
      }
    >
      <div className="gd-sa-page-stack">
        {vendor.cover && <img className="gd-sa-drawer-cover" src={vendor.cover} alt={vendor.name} />}
        <div className="gd-sa-badge-row">
          <Status domain="verification" value={getVerificationStatus(vendor)} />
          <Status domain="account" value={getAccountStatus(vendor)} />
          <Status domain="content" value={getOperationalStatus(vendor)} />
          <Status domain="content" value={getStorefrontStatus(vendor)} />
        </div>
        <div className="gd-sa-tabs">
          <button type="button" className={tab === "summary" ? "active" : ""} onClick={() => setTab("summary")}>Overview</button>
          <button type="button" className={tab === "products" ? "active" : ""} onClick={() => setTab("products")}>Menu ({products.length})</button>
          <button type="button" className={tab === "orders" ? "active" : ""} onClick={() => setTab("orders")}>Orders ({orders.length})</button>
          <button type="button" className={tab === "docs" ? "active" : ""} onClick={() => setTab("docs")}>Legal</button>
        </div>

        {tab === "summary" && (
          <>
            <DetailList
              items={[
                ["Category", vendor.category],
                ["Location", vendor.location],
                ["Hours", vendor.hours],
                ["Owner", `${owner.name} (${owner.phone})`],
                ["Orders", orders.length],
                ["Gross order value", formatPrice(finance.grossOrderValue)],
                ["Commission", `${finance.commissionRate}% (${formatPrice(finance.commissionGenerated)})`],
                ["Business earnings", formatPrice(finance.businessEarnings)],
                ["Outstanding payout", formatPrice(finance.outstandingPayouts)],
              ]}
            />
            <div className="gd-sa-quick-actions">
              <button type="button" className="gd-secondary" onClick={onEdit}>Edit info</button>
              <button type="button" className="gd-secondary" onClick={onOwner}>Manage owner</button>
              <button type="button" className="gd-secondary" onClick={onVerify}>Verification</button>
              <button type="button" className="gd-sa-danger" onClick={onStatus}>
                {getAccountStatus(vendor) === "suspended" ? "Reactivate" : "Suspend / Status"}
              </button>
            </div>
          </>
        )}

        {tab === "products" && (
          <SectionPanel title={`Menu items (${products.length})`}>
            {products.slice(0, 10).map((p) => (
              <div className="gd-sa-rank-row" key={p.id}>
                <img className="gd-thumb" src={p.image} alt="" />
                <div>
                  <strong>{p.name}</strong>
                  <small>{p.category}</small>
                </div>
                <b>{formatPrice(p.price)}</b>
              </div>
            ))}
            {!products.length && <EmptyState compact title="No products" text="Add products inside the business workspace." />}
          </SectionPanel>
        )}

        {tab === "orders" && (
          <SectionPanel title="Recent orders">
            {orders.slice(0, 8).map((o) => (
              <Link className="gd-sa-rank-row" to="/dashboard/orders/$id" params={{ id: o.id }} key={o.id}>
                <div>
                  <strong>{displayOrderNumber(o)}</strong>
                  <small>{dateLabel(o.created_at)}</small>
                </div>
                <OrderBadge order={o} />
                <b>{formatPrice(orderTotal(o))}</b>
              </Link>
            ))}
            {!orders.length && <EmptyState compact title="No orders yet" text="Orders placed with this business will appear here." />}
          </SectionPanel>
        )}

        {tab === "docs" && (
          <SectionPanel title="Verification & legal documents">
            {docs.map((doc) => (
              <div className="gd-sa-attention-row" key={doc.id}>
                {doc.status === "verified" ? (
                  <CheckCircle2 size={16} color="var(--gd-green)" aria-hidden="true" />
                ) : (
                  <ShieldCheck size={16} aria-hidden="true" />
                )}
                <span className="gd-sa-flex-1">{doc.label}</span>
                <Status domain="verification" value={doc.status} />
              </div>
            ))}
          </SectionPanel>
        )}
      </div>
    </DetailDrawer>
  );
}
