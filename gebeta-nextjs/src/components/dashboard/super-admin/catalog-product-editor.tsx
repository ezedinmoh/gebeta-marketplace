"use client";
import { useState } from "react";
import { Link } from "@/lib/navigation";
import { ArrowRight, Archive, GitBranch, Trash2 } from "lucide-react";
import type { Product, Vendor } from "@/lib/catalog";
import { formatPrice } from "@/lib/catalog";
import { getEffectiveBranches } from "@/services/dashboard/business-rules";
import {
  CATALOG_CATEGORIES,
  canPermanentlyDeleteProduct,
  getBranchAvailabilitySummary,
  getProductAvailabilityLabel,
  getPublicationStatus,
} from "@/services/dashboard/catalog-rules";
import type { Order } from "@/services/types";
import { useDashboardMutation } from "../hooks";
import { DetailList, dateLabel } from "./page-utils";
import { DetailDrawer, InlineNotice, LoadingButton, SectionPanel, Status } from "./ui";

const IMAGE_PRESETS = [
  { label: "Avocado Gold", value: "/assets/product-avocado-gold.webp" },
  { label: "Mango Sunrise", value: "/assets/product-mango-sunrise.webp" },
  { label: "Spris Special", value: "/assets/product-spris-special.webp" },
  { label: "Cheeseburger", value: "/assets/food-cheeseburger.webp" },
  { label: "Pepperoni Pizza", value: "/assets/food-pepperoni-pizza.webp" },
  { label: "Beyaynetu", value: "/assets/food-beyaynetu.webp" },
  { label: "Doro Wat", value: "/assets/food-doro-wat.webp" },
  { label: "Macchiato", value: "/assets/food-macchiato.webp" },
  { label: "Cheesecake", value: "/assets/food-cheesecake.webp" },
];

export function CatalogProductEditorDrawer({
  product,
  vendors,
  onClose,
}: {
  product?: Product;
  vendors: Vendor[];
  onClose: () => void;
}) {
  const mutation = useDashboardMutation();
  const [name, setName] = useState(product?.name ?? "");
  const [vendorId, setVendorId] = useState(product?.vendorId ?? vendors[0]?.id ?? "");
  const [category, setCategory] = useState<string>(product?.category ?? "Ethiopian");
  const [sku, setSku] = useState(product?.sku ?? "");
  const [shortDescription, setShortDescription] = useState(product?.shortDescription ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [price, setPrice] = useState(product ? String(product.price) : "");
  const [originalPrice, setOriginalPrice] = useState(product?.originalPrice ? String(product.originalPrice) : "");
  const [discountStart, setDiscountStart] = useState(product?.discountStart ?? "");
  const [discountEnd, setDiscountEnd] = useState(product?.discountEnd ?? "");
  const [image, setImage] = useState(product?.image ?? IMAGE_PRESETS[0]!.value);
  const [gallery, setGallery] = useState((product?.gallery ?? []).join(", "));
  const [variants, setVariants] = useState(
    (product?.variantItems ?? []).map((v) => `${v.name}:${v.priceAdjustment}${v.sku ? `:${v.sku}` : ""}`).join(", "),
  );
  const [tags, setTags] = useState((product?.tags ?? []).join(", "));
  const [allergens, setAllergens] = useState((product?.allergens ?? []).join(", "));
  const [servingSize, setServingSize] = useState(product?.servingSize ?? "");
  const [prepMinutes, setPrepMinutes] = useState(String(product?.prepMinutes ?? product?.deliveryTime ?? 20));
  const [publicationStatus, setPublicationStatus] = useState<"draft" | "published" | "hidden" | "archived">(
    product ? getPublicationStatus(product) : "published",
  );
  const [availabilityState, setAvailabilityState] = useState<"available" | "unavailable" | "temporarily_unavailable" | "out_of_stock">(
    product ? getProductAvailabilityLabel(product) : "available",
  );
  const [featured, setFeatured] = useState(Boolean(product?.featured));
  const [error, setError] = useState("");

  const vendor = vendors.find((v) => v.id === vendorId);
  const affectedBranches = vendor ? getEffectiveBranches(vendor) : [];

  async function save() {
    if (name.trim().length < 2 || Number(price) <= 0) {
      setError("Enter a product name (2+ chars) and a positive base price.");
      return;
    }
    try {
      await mutation.mutateAsync({
        resource: "products",
        action: product ? "update" : "create",
        ...(product ? { id: product.id } : {}),
        value: "save",
        shopId: vendorId,
        name: name.trim(),
        amount: Number(price),
        message: description.trim(),
        payload: {
          vendorId,
          category,
          sku,
          shortDescription,
          originalPrice: Number(originalPrice) || 0,
          discountStart,
          discountEnd,
          image,
          gallery,
          variants,
          tags,
          allergens,
          servingSize,
          prepMinutes: Number(prepMinutes) || 20,
          publicationStatus,
          availabilityState,
          featured,
        },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save product.");
    }
  }

  return (
    <DetailDrawer
      title={product ? `Edit product · ${product.name}` : "Create product"}
      eyebrow="PLATFORM CATALOG EDITOR"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </button>
          <LoadingButton className="gd-primary" pending={mutation.isPending} onClick={() => void save()}>
            {product ? "Save changes" : "Create product"}
          </LoadingButton>
        </>
      }
    >
      <div className="gd-sa-page-stack">
        {error && <InlineNotice tone="danger">{error}</InlineNotice>}
        {vendor && (
          <InlineNotice tone="info">
            Global edit affects <strong>{affectedBranches.length} branch(es)</strong> of {vendor.name}:{" "}
            {affectedBranches.map((b) => b.name).join(", ")}. Branch overrides stay intact.
          </InlineNotice>
        )}

        <SectionPanel title="Basic information">
          <div className="gd-sa-form-grid">
            <label>Product name *<input value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label>Business
              <select value={vendorId} disabled={Boolean(product)} onChange={(e) => setVendorId(e.target.value)}>
                {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </label>
            <label>Category
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATALOG_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label>SKU (optional)<input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="e.g. BRG-101" /></label>
            <label className="gd-sa-span-2">Short description<input value={shortDescription} onChange={(e) => setShortDescription(e.target.value)} /></label>
            <label className="gd-sa-span-2">Full description<textarea value={description} onChange={(e) => setDescription(e.target.value)} /></label>
          </div>
        </SectionPanel>

        <SectionPanel title="Pricing & discounts">
          <div className="gd-sa-form-grid">
            <label>Base price (ETB) *<input type="number" min={1} value={price} onChange={(e) => setPrice(e.target.value)} /></label>
            <label>Original / strike price (ETB)<input type="number" min={0} value={originalPrice} onChange={(e) => setOriginalPrice(e.target.value)} /></label>
            <label>Discount start<input type="date" value={discountStart} onChange={(e) => setDiscountStart(e.target.value)} /></label>
            <label>Discount end<input type="date" value={discountEnd} onChange={(e) => setDiscountEnd(e.target.value)} /></label>
          </div>
        </SectionPanel>

        <SectionPanel title="Media (demo presets & gallery)">
          <div className="gd-sa-form-grid">
            <label className="gd-sa-span-2">Primary image
              <select value={image} onChange={(e) => setImage(e.target.value)}>
                {IMAGE_PRESETS.map((img) => <option key={img.value} value={img.value}>{img.label}</option>)}
              </select>
            </label>
            <label className="gd-sa-span-2">Gallery URLs (comma-separated)<input value={gallery} onChange={(e) => setGallery(e.target.value)} placeholder="/assets/..." /></label>
          </div>
        </SectionPanel>

        <SectionPanel title="Variants & attributes">
          <div className="gd-sa-form-grid">
            <label className="gd-sa-span-2">Variants (name:priceAdj:sku, ...)<input value={variants} onChange={(e) => setVariants(e.target.value)} placeholder="Small:0:SM, Large:80:LG" /></label>
            <label>Tags<input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Popular, Spicy" /></label>
            <label>Allergens<input value={allergens} onChange={(e) => setAllergens(e.target.value)} placeholder="Dairy, Nuts" /></label>
            <label>Serving size<input value={servingSize} onChange={(e) => setServingSize(e.target.value)} placeholder="e.g. 1 plate" /></label>
            <label>Prep time (min)<input type="number" min={5} value={prepMinutes} onChange={(e) => setPrepMinutes(e.target.value)} /></label>
          </div>
          <p className="gd-sa-kpi-note gd-sa-spacer-xs">Availability controls are used globally and per branch (no stock quantity tracking).</p>
        </SectionPanel>

        <SectionPanel title="Publication & availability (separate)">
          <div className="gd-sa-form-grid">
            <label>Publication status
              <select
                value={publicationStatus}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "draft" || v === "published" || v === "hidden" || v === "archived") setPublicationStatus(v);
                }}
              >
                <option value="draft">Draft</option>
                <option value="published">Published (direct)</option>
                <option value="hidden">Hidden</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            <label>Default availability
              <select
                value={availabilityState}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "available" || v === "unavailable" || v === "temporarily_unavailable" || v === "out_of_stock") setAvailabilityState(v);
                }}
              >
                <option value="available">Available</option>
                <option value="unavailable">Unavailable</option>
                <option value="temporarily_unavailable">Temp. unavailable</option>
                <option value="out_of_stock">Out of stock</option>
              </select>
            </label>
            <label className="gd-sa-check-row gd-sa-span-2"><input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} /><span>Featured product</span></label>
          </div>
        </SectionPanel>
      </div>
    </DetailDrawer>
  );
}

export function CatalogQuickViewDrawer({
  product,
  vendor,
  orders,
  onClose,
  onEdit,
  onBranches,
}: {
  product: Product;
  vendor: Vendor | undefined;
  orders: Order[];
  onClose: () => void;
  onEdit: () => void;
  onBranches: () => void;
}) {
  const mutation = useDashboardMutation();
  const pub = getPublicationStatus(product);
  const avail = getProductAvailabilityLabel(product);
  const branchSummary = getBranchAvailabilitySummary(product, vendor);
  const deleteCheck = canPermanentlyDeleteProduct(product, orders);

  return (
    <DetailDrawer
      title={product.name}
      eyebrow={`PRODUCT · ${product.id}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onEdit}>Edit</button>
          <Link className="gd-primary" to="/dashboard/products/$id" params={{ id: product.id }}>
            Full editor <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </>
      }
    >
      <div className="gd-sa-page-stack">
        <img className="gd-sa-drawer-cover" src={product.image} alt={product.name} />
        <div className="gd-sa-badge-row">
          <Status domain="content" value={pub} />
          <Status domain="content" value={avail} />
        </div>
        <DetailList
          items={[
            ["Business", vendor?.name ?? product.vendorId],
            ["Category", product.category],
            ["Base price", formatPrice(product.price)],
            ["SKU", product.sku || "—"],
            ["Branches available", `${branchSummary.available} / ${branchSummary.total}`],
            ["Updated", product.updatedAt ? dateLabel(product.updatedAt) : "Seeded"],
          ]}
        />
        <div className="gd-sa-quick-actions">
          <button type="button" className="gd-secondary" onClick={onBranches}>
            <GitBranch size={14} aria-hidden="true" /> Branch settings
          </button>
          <button
            type="button"
            className="gd-secondary"
            disabled={mutation.isPending}
            onClick={() => void mutation.mutateAsync({ resource: "products", action: "update", id: product.id, value: pub === "archived" ? "restore" : "archive" })}
          >
            <Archive size={14} aria-hidden="true" /> {pub === "archived" ? "Restore" : "Archive"}
          </button>
          {deleteCheck.allowed && (
            <button
              type="button"
              className="gd-sa-danger"
              disabled={mutation.isPending}
              onClick={() => {
                void mutation.mutateAsync({ resource: "products", action: "delete", id: product.id, value: "delete" });
                onClose();
              }}
            >
              <Trash2 size={14} aria-hidden="true" /> Delete
            </button>
          )}
        </div>
        <SectionPanel title="Price history (recorded changes)">
          {(product.priceHistory ?? []).map((entry) => (
            <div className="gd-sa-event-item" key={entry.id}>
              <strong>{formatPrice(entry.previousPrice)} → {formatPrice(entry.newPrice)}</strong>
              <small>{entry.actor} · {dateLabel(entry.timestamp)}</small>
            </div>
          ))}
          {!(product.priceHistory?.length) && (
            <p className="gd-sa-kpi-note">No price changes recorded yet. Base price: {formatPrice(product.price)}.</p>
          )}
        </SectionPanel>
      </div>
    </DetailDrawer>
  );
}
