import { useState } from "react";
import { MapPin, Star, Clock } from "lucide-react";
import type { BusinessBranch, Category, Product, Vendor } from "@/lib/catalog";
import { formatPrice } from "@/lib/catalog";
import { getOperationalStatus, getVerificationStatus } from "@/services/dashboard/business-rules";
import { useDashboardMutation } from "../hooks";
import { ModalDialog } from "./controls";
import { InlineNotice, LoadingButton, Status } from "./ui";

const CATEGORIES: Category[] = [
  "Juices",
  "Coffee",
  "Burgers",
  "Pizza",
  "Ethiopian",
  "Fasting",
  "Bakery",
  "Desserts",
  "Groceries",
  "Drinks",
];

const PRODUCT_IMAGES = [
  { label: "Avocado Gold", value: "/assets/product-avocado-gold.webp" },
  { label: "Mango Sunrise", value: "/assets/product-mango-sunrise.webp" },
  { label: "Cheeseburger", value: "/assets/food-cheeseburger.webp" },
  { label: "Pepperoni Pizza", value: "/assets/food-pepperoni-pizza.webp" },
  { label: "Beyaynetu", value: "/assets/food-beyaynetu.webp" },
  { label: "Doro Wat", value: "/assets/food-doro-wat.webp" },
  { label: "Macchiato", value: "/assets/food-macchiato.webp" },
  { label: "Cheesecake", value: "/assets/food-cheesecake.webp" },
];

export function BusinessProductEditorDialog({
  vendor,
  product,
  duplicateFrom,
  menuCategories,
  onClose,
}: {
  vendor: Vendor;
  product?: Product;
  duplicateFrom?: Product;
  menuCategories: string[];
  onClose: () => void;
}) {
  const mutation = useDashboardMutation();
  const base = product ?? duplicateFrom;
  const [name, setName] = useState(duplicateFrom ? `${duplicateFrom.name} (Copy)` : base?.name ?? "");
  const [amharic, setAmharic] = useState(base?.amharic ?? "");
  const [category, setCategory] = useState<string>(base?.category ?? "Ethiopian");
  const [menuCategory, setMenuCategory] = useState(base?.menuCategory ?? menuCategories[0] ?? "");
  const [price, setPrice] = useState(base ? String(base.price) : "");
  const [originalPrice, setOriginalPrice] = useState(base?.originalPrice ? String(base.originalPrice) : "");
  const [image, setImage] = useState(base?.image ?? PRODUCT_IMAGES[0]!.value);
  const [description, setDescription] = useState(base?.description ?? "");
  const [availabilityState, setAvailabilityState] = useState<string>(
    base?.availabilityState ?? (base?.available === false ? "unavailable" : "available"),
  );
  const [trackStock, setTrackStock] = useState(Boolean(base?.trackStock));
  const [stock, setStock] = useState(String(base?.stock ?? 0));
  const [prepMinutes, setPrepMinutes] = useState(String(base?.prepMinutes ?? base?.deliveryTime ?? 20));
  const [dietaryTags, setDietaryTags] = useState((base?.dietaryTags ?? []).join(", "));
  const [variants, setVariants] = useState(
    (base?.variants ?? []).map((o) => `${o.name}:${o.price}`).join(", "),
  );
  const [addons, setAddons] = useState(
    (base?.addons ?? []).map((o) => `${o.name}:${o.price}`).join(", "),
  );
  const [published, setPublished] = useState(base?.published !== false);
  const [featured, setFeatured] = useState(Boolean(base?.featured));
  const [error, setError] = useState("");

  async function save() {
    if (name.trim().length < 2 || Number(price) < 1) {
      setError("Enter a product name and positive price.");
      return;
    }
    try {
      await mutation.mutateAsync({
        resource: "businesses",
        action: "update",
        id: vendor.id,
        value: "product_save",
        name: name.trim(),
        amount: Number(price),
        message: description.trim(),
        payload: {
          ...(product ? { productId: product.id } : {}),
          amharic,
          category,
          menuCategory,
          originalPrice: Number(originalPrice) || 0,
          image,
          availabilityState,
          trackStock,
          stock: Number(stock) || 0,
          prepMinutes: Number(prepMinutes) || 20,
          dietaryTags,
          variants,
          addons,
          published,
          featured,
        },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save product.");
    }
  }

  return (
    <ModalDialog
      title={product ? `Edit product · ${product.name}` : duplicateFrom ? "Duplicate product" : `Add product · ${vendor.name}`}
      description="Platform-managed catalog update reflected locally in the storefront demo."
      size="wide"
      pending={mutation.isPending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose}>Cancel</button>
          <LoadingButton className="gd-primary" pending={mutation.isPending} onClick={() => void save()}>
            {product ? "Save product" : "Create product"}
          </LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-grid">
        {error && <div className="gd-sa-span-2"><InlineNotice tone="danger">{error}</InlineNotice></div>}
        <label>Product name *<input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Amharic label<input value={amharic} onChange={(e) => setAmharic(e.target.value)} /></label>
        <label>Platform category
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label>Menu section<input value={menuCategory} onChange={(e) => setMenuCategory(e.target.value)} placeholder="e.g. Specials, Drinks" /></label>
        <label>Price (ETB) *<input type="number" min={1} value={price} onChange={(e) => setPrice(e.target.value)} /></label>
        <label>Original / strike price (ETB)<input type="number" min={0} value={originalPrice} onChange={(e) => setOriginalPrice(e.target.value)} /></label>
        <label>Availability
          <select value={availabilityState} onChange={(e) => setAvailabilityState(e.target.value)}>
            <option value="available">Available</option>
            <option value="unavailable">Unavailable</option>
            <option value="temporarily_unavailable">Temporarily unavailable</option>
            <option value="out_of_stock">Out of stock</option>
          </select>
        </label>
        <label>Image preset (demo)
          <select value={image} onChange={(e) => setImage(e.target.value)}>
            {PRODUCT_IMAGES.map((img) => <option key={img.value} value={img.value}>{img.label}</option>)}
          </select>
        </label>
        <label>Prep time (min)<input type="number" min={5} value={prepMinutes} onChange={(e) => setPrepMinutes(e.target.value)} /></label>
        <label>Dietary / allergen tags<input value={dietaryTags} onChange={(e) => setDietaryTags(e.target.value)} placeholder="Fasting, Vegan, Nuts" /></label>
        <label>Variants (name:price, ...)<input value={variants} onChange={(e) => setVariants(e.target.value)} placeholder="Small:120, Large:180" /></label>
        <label>Add-ons / extras (name:price, ...)<input value={addons} onChange={(e) => setAddons(e.target.value)} placeholder="Extra cheese:40, Fries:70" /></label>
        <label className="gd-sa-check-row"><input type="checkbox" checked={trackStock} onChange={(e) => setTrackStock(e.target.checked)} /><span>Track inventory quantity</span></label>
        {trackStock && <label>Stock qty<input type="number" min={0} value={stock} onChange={(e) => setStock(e.target.value)} /></label>}
        <label className="gd-sa-span-2">Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} /></label>
        <label className="gd-sa-check-row"><input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} /><span>Published on storefront</span></label>
        <label className="gd-sa-check-row"><input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} /><span>Featured product</span></label>
      </div>
    </ModalDialog>
  );
}

export function BulkProductUpdateDialog({
  vendor,
  ids,
  branches,
  onClose,
}: {
  vendor: Vendor;
  ids: string[];
  branches: BusinessBranch[];
  onClose: () => void;
}) {
  const mutation = useDashboardMutation();
  const [mode, setMode] = useState<"availability" | "publish" | "category" | "price_pct" | "branch" | "delete">("availability");
  const [availabilityState, setAvailabilityState] = useState("unavailable");
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [branchState, setBranchState] = useState("unavailable");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [published, setPublished] = useState(true);
  const [category, setCategory] = useState<string>("Ethiopian");
  const [percent, setPercent] = useState("5");
  const [error, setError] = useState("");

  async function apply() {
    if (mode === "delete" && !confirmDelete) {
      setError("Confirm deletion before removing selected products.");
      return;
    }
    try {
      await mutation.mutateAsync({
        resource: "businesses",
        action: "update",
        id: vendor.id,
        value: "product_bulk",
        payload: {
          ids: ids.join(","),
          mode,
          availabilityState,
          branchId,
          branchState,
          published,
          category,
          percent: Number(percent) || 0,
        },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not run bulk update.");
    }
  }

  return (
    <ModalDialog
      title={`Bulk update ${ids.length} product(s)`}
      description="Applies the selected change to all checked items in this business catalog."
      pending={mutation.isPending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose}>Cancel</button>
          <LoadingButton
            className={mode === "delete" ? "gd-sa-danger" : "gd-primary"}
            pending={mutation.isPending}
            onClick={() => void apply()}
          >
            {mode === "delete" ? "Delete selected" : "Apply update"}
          </LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-stack">
        {error && <InlineNotice tone="danger">{error}</InlineNotice>}
        <label>
          Operation
          <select
            value={mode}
            onChange={(e) => {
              const v = e.target.value;
              if (
                v === "availability" ||
                v === "publish" ||
                v === "category" ||
                v === "price_pct" ||
                v === "branch" ||
                v === "delete"
              ) {
                setMode(v);
              }
            }}
          >
            <option value="availability">Change global availability</option>
            <option value="branch">Update availability for one branch</option>
            <option value="publish">Publish / unpublish</option>
            <option value="category">Move to category</option>
            <option value="price_pct">Adjust price by %</option>
            <option value="delete">Bulk delete (requires confirmation)</option>
          </select>
        </label>
        {mode === "branch" && (
          <>
            <label>Branch
              <select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </label>
            <label>Branch availability
              <select value={branchState} onChange={(e) => setBranchState(e.target.value)}>
                <option value="available">Available</option>
                <option value="unavailable">Unavailable</option>
                <option value="out_of_stock">Out of stock</option>
              </select>
            </label>
          </>
        )}
        {mode === "delete" && (
          <label className="gd-sa-check-row">
            <input type="checkbox" checked={confirmDelete} onChange={(e) => setConfirmDelete(e.target.checked)} />
            <span>I confirm deleting {ids.length} product(s) from the local demo catalog.</span>
          </label>
        )}
        {mode === "availability" && (
          <label>New availability
            <select value={availabilityState} onChange={(e) => setAvailabilityState(e.target.value)}>
              <option value="available">Available</option>
              <option value="unavailable">Unavailable</option>
              <option value="temporarily_unavailable">Temporarily unavailable</option>
              <option value="out_of_stock">Out of stock</option>
            </select>
          </label>
        )}
        {mode === "publish" && (
          <label className="gd-sa-check-row"><input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} /><span>Publish selected items</span></label>
        )}
        {mode === "category" && (
          <label>Target category
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        )}
        {mode === "price_pct" && (
          <label>Price adjustment (%) — negative to discount<input type="number" min={-90} max={200} value={percent} onChange={(e) => setPercent(e.target.value)} /></label>
        )}
      </div>
    </ModalDialog>
  );
}

export function CustomerStorefrontPreviewDialog({
  vendor,
  products,
  onClose,
}: {
  vendor: Vendor;
  products: Product[];
  onClose: () => void;
}) {
  const visible = products.filter((p) => p.published !== false).slice(0, 6);
  const op = getOperationalStatus(vendor);
  const ver = getVerificationStatus(vendor);

  return (
    <ModalDialog
      title={`View as Customer · ${vendor.name}`}
      description="Read-only preview of how this storefront appears in the customer app. No customer account is impersonated."
      size="wide"
      onClose={onClose}
      footer={<button type="button" className="gd-primary" onClick={onClose}>Close preview</button>}
    >
      <div className="gd-sa-preview-phone">
        <img className="gd-sa-preview-cover" src={vendor.cover} alt={vendor.name} />
        <div className="gd-sa-preview-body">
          <div className="gd-sa-preview-head">
            <div>
              <h3>{vendor.name}</h3>
              <small>{vendor.category}</small>
            </div>
            <div className="gd-sa-badge-row">
              <Status domain="verification" value={ver} />
              <Status domain="content" value={op} />
            </div>
          </div>
          <p>{vendor.description}</p>
          <div className="gd-sa-preview-meta">
            <span><Star size={13} fill="currentColor" /> {vendor.rating} ({vendor.reviews})</span>
            <span><Clock size={13} /> {vendor.deliveryTime}</span>
            <span><MapPin size={13} /> {vendor.location}</span>
          </div>
          <div className="gd-sa-preview-menu">
            {visible.map((p) => (
              <div className="gd-sa-preview-item" key={p.id}>
                <img src={p.image} alt="" />
                <div>
                  <strong>{p.name}</strong>
                  <small>{formatPrice(p.price)}</small>
                </div>
                <Status domain="content" value={p.available === false ? "unavailable" : "available"} />
              </div>
            ))}
            {!visible.length && <p className="gd-sa-kpi-note">No published products visible yet.</p>}
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
