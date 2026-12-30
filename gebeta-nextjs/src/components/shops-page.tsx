"use client";
import { VendorCover } from "./vendor-cover";
import { SafeImage } from "./safe-image";
import { useCatalog } from "./catalog-store";
import { Link, useNavigate, useSearch } from "@/lib/navigation";
import { ArrowRight, Clock3, Heart, MapPin, Search, Star, Store, Users, X } from "lucide-react";
import { type Vendor } from "@/lib/catalog";
import { MarketplaceShell, ProductCard } from "./marketplace";
import { useShopping } from "./shopping-store";

export function StoreCard({ vendor }: { vendor: Vendor }) {
  const { products} = useCatalog();
  const { followedStores, toggleFollow } = useShopping();
  const followed = followedStores.includes(vendor.id);
  const items = products.filter((product) => product.vendorId === vendor.id).slice(0, 3);
  return (
    <article className="directory-store-card">
      <div className={`directory-store-cover store-${vendor.tone}`}>
        <span className="store-badge">{vendor.badge}</span>
        <VendorCover vendor={vendor} />
        <span className="cover-avatar">{vendor.initials}</span>
      </div>
      <div className="directory-store-body">
        <div className="directory-store-title">
          <span className={`store-initial ${vendor.tone}`}>{vendor.initials}</span>
          <div>
            <Link to="/shop/$id" params={{ id: vendor.id }}>
              <h2>{vendor.name}</h2>
            </Link>
            <p>{vendor.category}</p>
          </div>
          <button
            className={followed ? "following" : ""}
            aria-label={`${followed ? "Unfollow" : "Follow"} ${vendor.name}`}
            onClick={() => toggleFollow(vendor.id)}
          >
            <Heart size={18} fill={followed ? "currentColor" : "none"} />
          </button>
        </div>
        <div className="directory-metrics">
          <span>
            <Star size={14} fill="currentColor" />
            {vendor.rating} <small>({vendor.reviews})</small>
          </span>
          <span>
            <Users size={14} />
            {vendor.followers}
          </span>
          <span>
            <Clock3 size={14} />
            {vendor.deliveryTime}
          </span>
        </div>
        <p className="directory-description">{vendor.description}</p>
        <div className="directory-thumbs">
          {items.map((item) => (
            <SafeImage
              key={item.id}
              src={item.image}
              alt={item.name}
              width={100}
              height={100}
              loading="lazy"
            />
          ))}
        </div>
        <div className="directory-location">
          <MapPin size={14} />
          {vendor.location}
          <span>Open · {vendor.hours}</span>
        </div>
        <Link className="visit-store-button" to="/shop/$id" params={{ id: vendor.id }}>
          Visit store <ArrowRight size={17} />
        </Link>
      </div>
    </article>
  );
}

export function ShopsPage() {
  const { products, vendors } = useCatalog();
  const search = useSearch({ from: "/shops" });
  const navigate = useNavigate({ from: "/shops" });
  const q = search.q ?? "";
  const category = search.category ?? "all";
  const filtered = vendors.filter(
    (vendor) =>
      `${vendor.name} ${vendor.category} ${vendor.description}`
        .toLowerCase()
        .includes(q.toLowerCase()) &&
      (category === "all" || vendor.category.toLowerCase().includes(category.toLowerCase())),
  );
  function update(patch: { q?: string | undefined; category?: string | undefined }) {
    void navigate({
      to: "/shops",
      search: (previous) => ({ ...previous, ...patch }),
      replace: true,
      resetScroll: false,
    });
  }
  return (
    <MarketplaceShell>
      <main className="shops-main">
        <section className="shops-hero">
          <span className="eyebrow">MEET THE MAKERS</span>
          <h1>
            Good food starts
            <br />
            <em>with good stores.</em>
          </h1>
          <p>Discover independent kitchens, cafés, fresh-press bars and bakeries across Addis.</p>
          <div>
            <span>
              <strong>{vendors.length}</strong>local stores
            </span>
            <span>
              <strong>{products.length}</strong>marketplace picks
            </span>
            <span>
              <strong>1</strong>delivery team
            </span>
          </div>
        </section>
        <label className="shops-search">
          <Search size={20} />
          <input
            aria-label="Search stores"
            placeholder="Search by store or what they make"
            value={q}
            onChange={(event) => update({ q: event.target.value || undefined })}
          />
          {q && (
            <button aria-label="Clear store search" onClick={() => update({ q: undefined })}>
              <X size={17} />
            </button>
          )}
        </label>
        <div className="shop-filter-chips">
          {["all", "Ethiopian", "Burgers", "Pizza", "Coffee", "Juices", "Desserts"].map((item) => (
            <button
              key={item}
              className={category === item ? "active" : ""}
              onClick={() => update({ category: item === "all" ? undefined : item })}
            >
              {item === "all" ? "All stores" : item}
            </button>
          ))}
        </div>
        <div className="directory-heading">
          <h2>{filtered.length} stores to explore</h2>
          <span>Bole & across Addis Ababa</span>
        </div>
        {filtered.length ? (
          <div className="directory-grid">
            {filtered.map((vendor) => (
              <StoreCard key={vendor.id} vendor={vendor} />
            ))}
          </div>
        ) : (
          <div className="menu-empty">
            <Store size={38} />
            <h2>No stores found.</h2>
            <p>Try a different name or browse every store.</p>
            <button
              className="market-primary"
              onClick={() => void navigate({ to: "/shops", search: {} })}
            >
              Show all stores
            </button>
          </div>
        )}
      </main>
    </MarketplaceShell>
  );
}

export function ShopPage({ vendor }: { vendor: Vendor }) {
  const { products} = useCatalog();
  const search = useSearch({ from: "/shop/$id" });
  const navigate = useNavigate({ from: "/shop/$id" });
  const { followedStores, toggleFollow } = useShopping();
  const items = products.filter((product) => product.vendorId === vendor.id);
  const category = search.category ?? "all";
  const filtered = items.filter((item) => category === "all" || item.category === category);
  const followed = followedStores.includes(vendor.id);
  const itemCategories = [...new Set(items.map((item) => item.category))];
  return (
    <MarketplaceShell>
      <main className="shop-detail-main">
        <Link to="/shops" className="back-link">
          ← All stores
        </Link>
        <section className={`shop-profile-cover store-${vendor.tone}`}>
          <VendorCover vendor={vendor} eager />
          <span className="cover-avatar">{vendor.initials}</span>
          <span className="store-badge">{vendor.badge}</span>
        </section>
        <section className="shop-profile">
          <span className={`store-initial ${vendor.tone}`}>{vendor.initials}</span>
          <div className="shop-profile-copy">
            <span className="eyebrow">GEBETA SELLER</span>
            <h1>{vendor.name}</h1>
            <p>{vendor.description}</p>
            <div className="shop-profile-meta">
              <span>
                <Star size={15} fill="currentColor" />
                {vendor.rating} ({vendor.reviews} reviews)
              </span>
              <span>
                <Users size={15} />
                {vendor.followers} followers
              </span>
              <span>
                <Clock3 size={15} />
                {vendor.deliveryTime}
              </span>
              <span>
                <MapPin size={15} />
                {vendor.location}
              </span>
            </div>
          </div>
          <div className="shop-open">
            <span>
              <i />
              Open now
            </span>
            <small>{vendor.hours}</small>
            <button className={followed ? "following" : ""} onClick={() => toggleFollow(vendor.id)}>
              <Heart size={17} fill={followed ? "currentColor" : "none"} />
              {followed ? "Following" : "Follow store"}
            </button>
          </div>
        </section>
        <div className="shop-menu-heading">
          <div>
            <span className="eyebrow">MADE BY {vendor.name.toUpperCase()}</span>
            <h2>
              Shop the store<em>.</em>
            </h2>
          </div>
          <span>{filtered.length} items</span>
        </div>
        <div className="menu-category-scroll">
          <button
            className={category === "all" ? "active" : ""}
            onClick={() =>
              void navigate({ to: ".", params: { id: vendor.id }, search: {}, replace: true })
            }
          >
            All
          </button>
          {itemCategories.map((item) => (
            <button
              key={item}
              className={category === item ? "active" : ""}
              onClick={() =>
                void navigate({
                  to: ".",
                  params: { id: vendor.id },
                  search: { category: item },
                  replace: true,
                })
              }
            >
              {item}
            </button>
          ))}
        </div>
        <div className="market-product-grid four">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
        <div className="shop-delivery-note">
          <Clock3 size={24} />
          <div>
            <strong>Delivered by the Gebeta team</strong>
            <p>
              The store prepares your order. A Gebeta rider picks it up and brings it to your
              destination.
            </p>
          </div>
          <Link to="/orders">
            How tracking works <ArrowRight size={16} />
          </Link>
        </div>
      </main>
    </MarketplaceShell>
  );
}
