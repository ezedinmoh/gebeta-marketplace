"use client";


import { usePreferences } from "./preferences-store";
import { SafeImage } from "./safe-image";
import { useCatalog } from "./catalog-store";
import { useEffect, useState} from "react";
import { Link, useNavigate } from "@/lib/navigation";

import {
  ArrowRight,
  BadgePercent,
  Bike,
  Check,
  Clock3,
  Coffee,
  CreditCard,
  Eye,
  Headphones,
  Heart,
  Leaf,
  Menu as ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Truck,
  } from "lucide-react";
import { formatSold, type Product } from "@/lib/catalog";
import { addItem, unitPrice } from "@/lib/juices";
import { useShopping } from "./shopping-store";





export function ProductCard({
  product,
  onQuickView,
  compact = false,
  rank,
}: {
  product: Product;
  onQuickView?: (product: Product) => void;
  compact?: boolean;
  rank?: number;
}) {
  const { getVendor } = useCatalog();
  const { preferences } = usePreferences();
  const { cart, setCart, favorites, setFavorites } = useShopping();
  const [added, setAdded] = useState(false);
  const navigate = useNavigate();
  const vendor = getVendor(product.vendorId);
  const saved = favorites.includes(product.id);
  useEffect(() => {
    if (!added) return;
    const timer = window.setTimeout(() => setAdded(false), 1800);
    return () => window.clearTimeout(timer);
  }, [added]);
  function quickAdd() {
    setCart(addItem(cart, { juice: product, size: "M", quantity: 1, unitPrice: unitPrice(product, "M") }));
    setAdded(true);
  }
  function orderNow() {
    setCart(addItem(cart, { juice: product, size: "M", quantity: 1, unitPrice: unitPrice(product, "M") }));
    void navigate({ to: "/checkout" });
  }
  return (
    <div
      className={`market-product-card ${compact ? "compact" : ""}`}
      // The whole card opens the product; its own buttons and links keep their jobs.
      role="link"
      tabIndex={0}
      onKeyDown={(event) => { if (event.key === "Enter" && event.target === event.currentTarget) void navigate({ to: "/product/$id", params: { id: product.id } }); }}
      onClick={(event) => {
        if ((event.target instanceof HTMLElement ? event.target : event.currentTarget).closest("a,button")) return;
        void navigate({ to: "/product/$id", params: { id: product.id } });
      }}
    >
      {rank && <span className={`rank-badge rank-${rank}`}>#{rank}</span>}
      {product.isNew && <span className="new-badge">NEW</span>}
      <div className={`market-product-picture tone-${product.tone}`}>
        <Link to="/product/$id" params={{ id: product.id }} aria-label={`View ${product.name}`}>
          <SafeImage src={product.image} alt={product.name} width={768} height={768} loading="lazy" />
        </Link>
        <button
          className={`favorite-button ${saved ? "saved" : ""}`}
          aria-label={`${saved ? "Unsave" : "Save"} ${product.name}`}
          aria-pressed={saved}
          onClick={() => setFavorites((current) => (saved ? current.filter((id) => id !== product.id) : [...current, product.id]))}
        >
          <Heart size={18} fill={saved ? "currentColor" : "none"} />
        </button>
        {onQuickView && (
          <button className="quick-view-button" aria-label={`Quick view ${product.name}`} onClick={() => onQuickView(product)}>
            <Eye size={18} />
          </button>
        )}
        {product.originalPrice && <span className="discount-badge">-{Math.round((1 - product.price / product.originalPrice) * 100)}%</span>}
      </div>
      <div className="market-product-copy">
        <Link to="/product/$id" params={{ id: product.id }} className="product-name">
          {preferences.language === "AM" && product.amharic ? product.amharic : product.name}
        </Link>
        <span className="amharic-name">{preferences.language === "AM" ? product.name : product.amharic}</span>
        <Link to="/shop/$id" params={{ id: product.vendorId }} className="product-store">
          <Store size={12} />
          {vendor?.name}
        </Link>
        <div className="product-meta">
          <span>
            <Star size={12} fill="currentColor" />
            {product.rating} <small>({product.reviews})</small>
          </span>
          <span>
            <Clock3 size={12} />
            {product.deliveryTime} min
          </span>
        </div>
        <div className="market-price">
          <strong>
            {product.price} <small>ETB</small>
          </strong>
          {product.originalPrice && <del>{product.originalPrice} ETB</del>}
        </div>
        <div className="sold-line">
          <span>{formatSold(product.sold)} sold</span>
          {product.freeDelivery && <span>Free delivery</span>}
        </div>
        <div className={`product-actions ${rank ? "rank-actions" : ""}`}>
          <button className={`quick-add ${added ? "added" : ""}`} onClick={quickAdd} aria-label={`Add ${product.name} to bag`}>
            {added ? (
              <>
                <Check size={16} />
                Added
              </>
            ) : (
              <>
                <ShoppingBag size={15} />
                Add to bag
              </>
            )}
          </button>
          <button type="button" className="order-link" onClick={orderNow} aria-label={`Order ${product.name} now`}>
            Order now
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}

export function TrustBar() {
  const items = [
    { icon: Bike, title: "Gebeta delivery team", text: "One team, from store to door" },
    { icon: ShieldCheck, title: "Buyer protection", text: "Your order is looked after" },
    { icon: CreditCard, title: "Secure payment", text: "Telebirr, CBE Birr or cash" },
    { icon: Headphones, title: "24/7 support", text: "Help whenever you need it" },
  ];
  return (
    <section className="trust-bar" data-reveal>
      {items.map(({ icon: Icon, title, text }) => (
        <div key={title}>
          <Icon size={25} />
          <span>
            <strong>{title}</strong>
            <small>{text}</small>
          </span>
        </div>
      ))}
    </section>
  );
}

export function SellStrip() {
  return (
    <section className="sell-strip" data-reveal>
      <div>
        <span className="eyebrow">YOUR BUSINESS. MORE TABLES.</span>
        <h2>
          Sell on Gebeta<em>.</em>
        </h2>
        <p>Reach hungry customers across Addis. You make it, our delivery team brings it.</p>
      </div>
      <Link to="/sell" className="light-button">
        Start selling <ArrowRight size={19} />
      </Link>
      <div className="sell-stats">
        <span>
          <strong>6</strong>
          <small>local stores</small>
        </span>
        <span>
          <strong>10</strong>
          <small>food categories</small>
        </span>
        <span>
          <strong>1</strong>
          <small>delivery team</small>
        </span>
      </div>
    </section>
  );
}

export const marketplaceIcons = { BadgePercent, Bike, Coffee, Leaf, Sparkles, Store, Truck };
