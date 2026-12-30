"use client";
import { useState } from "react";
import { Link } from "@/lib/navigation";
import { ArrowLeft, Archive, GitBranch } from "lucide-react";
import type { Product } from "@/lib/catalog";
import { formatPrice } from "@/lib/catalog";
import { getEffectiveBranches } from "@/services/dashboard/business-rules";
import {
  getProductAvailabilityLabel,
  getPublicationStatus,
} from "@/services/dashboard/catalog-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import { useDashboardMutation } from "../hooks";
import { CatalogBranchAvailabilityDrawer } from "./catalog-branch-drawer";
import { CatalogProductEditorDrawer } from "./catalog-product-editor";
import { DetailList, dateLabel } from "./page-utils";
import { SectionPanel, Status } from "./ui";

export function SuperAdminProductDetailPage({
  product,
  data,
}: {
  product: Product;
  data: DashboardData;
}) {
  const mutation = useDashboardMutation();
  const vendor = data.vendors.find((v) => v.id === product.vendorId);
  const branches = vendor ? getEffectiveBranches(vendor) : [];
  const [showEdit, setShowEdit] = useState(false);
  const [showBranches, setShowBranches] = useState(false);
  const pub = getPublicationStatus(product);
  const avail = getProductAvailabilityLabel(product);

  const deliveredUnits = data.orders
    .filter((o) => o.status === "delivered")
    .reduce((sum, o) => sum + o.items.filter((i) => i.productId === product.id).reduce((s, i) => s + i.quantity, 0), 0);

  return (
    <div className="gd-sa-page-stack">
      <Link className="gd-back-link" to="/dashboard/products">
        <ArrowLeft size={16} aria-hidden="true" /> All products
      </Link>

      <section className="gd-sa-biz-header">
        <div className="gd-sa-biz-header-main">
          <img className="gd-sa-biz-logo" src={product.image} alt={product.name} />
          <div className="gd-sa-biz-identity">
            <div className="gd-sa-badge-row">
              <h1>{product.name}</h1>
              <span className="gd-sa-biz-id">{product.id}</span>
            </div>
            <p>
              {vendor ? <Link to="/dashboard/businesses/$id" params={{ id: vendor.id }}>{vendor.name}</Link> : product.vendorId} ·{" "}
              {product.category} · <strong>{formatPrice(product.price)}</strong>
            </p>
            <div className="gd-sa-badge-row">
              <Status domain="content" value={pub} />
              <Status domain="content" value={avail} />
              {product.featured && <Status value="vip" />}
            </div>
          </div>
        </div>
        <div className="gd-sa-biz-header-actions">
          <button type="button" className="gd-primary" onClick={() => setShowEdit(true)}>Edit product</button>
          <button type="button" className="gd-secondary" onClick={() => setShowBranches(true)}>
            <GitBranch size={14} aria-hidden="true" /> Branches ({branches.length})
          </button>
          <button
            type="button"
            className="gd-secondary"
            disabled={mutation.isPending}
            onClick={() => void mutation.mutateAsync({ resource: "products", action: "update", id: product.id, value: pub === "archived" ? "restore" : "archive" })}
          >
            <Archive size={14} aria-hidden="true" /> {pub === "archived" ? "Restore" : "Archive"}
          </button>
        </div>
      </section>

      <div className="gd-sa-grid-2">
        <SectionPanel title="Product specification">
          <DetailList
            items={[
              ["SKU", product.sku || "—"],
              ["Category", product.category],
              ["Base price", formatPrice(product.price)],
              ["Original / strike price", product.originalPrice ? formatPrice(product.originalPrice) : "—"],
              ["Prep time", `${product.prepMinutes ?? product.deliveryTime} min`],
              ["Availability mode", "Availability controls (no stock tracking)"],
              ["Delivered order units", deliveredUnits],
              ["Catalog rating", `★ ${product.rating} (${product.reviews} reviews)`],
            ]}
          />
          <p className="gd-sa-spacer-sm">{product.description}</p>
        </SectionPanel>

        <SectionPanel title="Price & edit history">
          <h3 className="gd-sa-subheading">Price changes</h3>
          {(product.priceHistory ?? []).map((h) => (
            <div className="gd-sa-event-item" key={h.id}>
              <strong>{formatPrice(h.previousPrice)} → {formatPrice(h.newPrice)}</strong>
              <small>{h.actor} · {dateLabel(h.timestamp)}</small>
            </div>
          ))}
          {!(product.priceHistory?.length) && <p className="gd-sa-kpi-note">No price changes recorded yet.</p>}

          <h3 className="gd-sa-subheading gd-sa-spacer-sm">Audit trail</h3>
          {(product.editHistory ?? []).map((h) => (
            <div className="gd-sa-event-item" key={h.id}>
              <strong>{h.summary}</strong>
              <small>{h.actor} · {dateLabel(h.timestamp)}</small>
            </div>
          ))}
          {!(product.editHistory?.length) && <p className="gd-sa-kpi-note">No edits logged yet.</p>}
        </SectionPanel>
      </div>

      {showEdit && <CatalogProductEditorDrawer product={product} vendors={data.vendors} onClose={() => setShowEdit(false)} />}
      {showBranches && vendor && <CatalogBranchAvailabilityDrawer product={product} vendor={vendor} onClose={() => setShowBranches(false)} />}
    </div>
  );
}
