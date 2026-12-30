"use client";
import { VendorCover } from "./vendor-cover";
import { SafeImage } from "./safe-image";
import { useCatalog } from "./catalog-store";
import { memo, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearch } from "@/lib/navigation";

import {
  ArrowRight,
  BadgePercent,
  Bike,
  Check,
  Clock3,
  Coffee,
  Croissant,
  CupSoda,
  Flame,
  Heart,
  IceCreamBowl,
  Leaf,
  PackageOpen,
  Pizza,
  Plus,
  Sandwich,
  ShoppingBasket,
  Sparkles,
  Star,
  Store,
  TicketPercent,
  Timer,
  Trophy,
  Users,
  Utensils,
  Wheat,
  Zap,
} from "lucide-react";
const rider = "/assets/delivery-rider-illustration.webp";
import { categories, coupons, formatSold, type Product } from "@/lib/catalog";
import { addItem, unitPrice } from "@/lib/juices";
import { MarketplaceShell, ProductCard, SectionHeading, SellStrip, TrustBar } from "./marketplace";
import { useShopping } from "./shopping-store";
import { useScrollReveal } from "@/hooks/use-scroll-reveal";
import { moreToLovePicks } from "@/lib/home-catalog";

const dealChannels = [
  { label: "Super Deals", icon: Zap, to: "/menu", search: { sort: "popular" }, tone: "violet" },
  {
    label: "Bundle Deals",
    icon: PackageOpen,
    to: "/",
    hash: "bundles",
    search: {},
    tone: "orange",
  },
  { label: "Free Delivery", icon: Bike, to: "/menu", search: { free: "1" }, tone: "green" },
  { label: "New Stores", icon: Store, to: "/shops", search: {}, tone: "rose" },
  { label: "Fasting Menu", icon: Leaf, to: "/menu", search: { fasting: "1" }, tone: "green" },
  {
    label: "Under 200 ETB",
    icon: BadgePercent,
    to: "/menu",
    search: { category: "under-200" },
    tone: "orange",
  },
  {
    label: "Top Rated",
    icon: Trophy,
    to: "/menu",
    search: { category: "top-rated" },
    tone: "violet",
  },
] as const;

const categoryIcons = {
  Juices: CupSoda,
  Coffee,
  Burgers: Sandwich,
  Pizza,
  Ethiopian: Utensils,
  Fasting: Wheat,
  Bakery: Croissant,
  Desserts: IceCreamBowl,
  Groceries: ShoppingBasket,
  Drinks: Coffee,
};

export { HeroCarousel } from "./homepage-hero";
import { HeroCarousel } from "./homepage-hero";

function Coupons() {
  const { getVendor } = useCatalog();
  const { claimedCoupons, claimCoupon } = useShopping();
  return (
    <section className="coupon-section" aria-labelledby="coupon-title" data-reveal>
      <div className="coupon-title">
        <TicketPercent size={23} />
        <span>
          <strong id="coupon-title">A little extra good.</strong>
          <small>Claim a store coupon before you order.</small>
        </span>
      </div>
      <div className="coupon-row">
        {coupons.map((coupon) => {
          const claimed = claimedCoupons.includes(coupon.id);
          return (
            <article className="coupon-ticket" key={coupon.id}>
              <div>
                <span className="coupon-store-icon">{getVendor(coupon.vendorId)?.initials}</span>
                <strong>ETB {coupon.amount} off</strong>
                <span>orders over ETB {coupon.minimum}</span>
                <small>{getVendor(coupon.vendorId)?.name}</small>
              </div>
              <button className={claimed ? "claimed" : ""} onClick={() => claimCoupon(coupon.id)} disabled={claimed}>
                {claimed ? (
                  <>
                    <Check size={14} />
                    Claimed
                  </>
                ) : (
                  "Claim"
                )}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/** Ticks on its own so the deal cards below are not re-rendered every second. */
function Countdown() {
  const [seconds, setSeconds] = useState(2 * 3600 + 34 * 60 + 18);
  useEffect(() => {
    const timer = window.setInterval(() => setSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const time = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60].map((value) => `${value}`.padStart(2, "0"));
  return (
    <div className="countdown" aria-label={`${time[0]} hours ${time[1]} minutes ${time[2]} seconds remaining`}>
      <Timer size={17} />
      Ends in{" "}
      {time.map((part, index) => (
        <span key={index}>
          <i key={part}>{part}</i>
        </span>
      ))}
    </div>
  );
}

const FlashDeals = memo(function FlashDeals() {
  const { products, getVendor } = useCatalog();
  const { cart, setCart } = useShopping();
  const navigate = useNavigate();
  const [lastAdded, setLastAdded] = useState<string | null>(null);
  return (
    <section className="market-section flash-section" id="flash-deals">
      <div className="flash-heading" data-reveal>
        <div>
          <span className="flash-icon">
            <Flame size={21} fill="currentColor" />
          </span>
          <span>
            <span className="eyebrow">QUICK, BEFORE THEY’RE GONE</span>
            <h2>
              Flash deals<i>.</i>
            </h2>
          </span>
        </div>
        <Countdown />
      </div>
      <div className="flash-grid" data-reveal-group>
        {[products[5], products[6], products[2], products[3]]
          .filter((product): product is Product => Boolean(product))
          .map((product) => {
            const soldPercent = Math.min(90, Math.round(product.sold / 30));
            return (
              <div
                className="flash-card is-clickable"
                key={product.id}
                role="link"
      tabIndex={0}
                onKeyDown={(event) => { if (event.key === "Enter" && event.target === event.currentTarget) void navigate({ to: "/product/$id", params: { id: product.id } }); }}
                onClick={(event) => {
                  if ((event.target instanceof HTMLElement ? event.target : event.currentTarget).closest("a,button")) return;
                  void navigate({ to: "/product/$id", params: { id: product.id } });
                }}
              >
                <Link to="/product/$id" params={{ id: product.id }} className={`flash-image tone-${product.tone}`}>
                  <SafeImage src={product.image} alt={product.name} width={768} height={768} loading="lazy" />
                  <span>-{Math.round((1 - product.price / (product.originalPrice ?? product.price)) * 100)}%</span>
                </Link>
                <div>
                  <Link to="/product/$id" params={{ id: product.id }}>
                    <strong>{product.name}</strong>
                  </Link>
                  <small>{getVendor(product.vendorId)?.name}</small>
                  <div className="flash-price">
                    <b>{product.price} ETB</b>
                    <del>{product.originalPrice} ETB</del>
                  </div>
                  <div className="sold-progress">
                    <span style={{ width: `${soldPercent}%` }} />
                    <small>
                      {soldPercent}% claimed · {formatSold(product.sold)} sold
                    </small>
                  </div>
                  <button
                    className="quick-add flash-add"
                    onClick={() => {
                      setCart(addItem(cart, { juice: product, size: "M", quantity: 1, unitPrice: unitPrice(product, "M") }));
                      setLastAdded(product.id);
                    }}
                    aria-label={`Add ${product.name} from flash deals`}
                  >
                    {lastAdded === product.id ? (
                      <>
                        <Check size={16} />
                        Added
                      </>
                    ) : (
                      <>
                        <Plus size={16} />
                        Add
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
      </div>
    </section>
  );
});

function BundleCard({ items, title }: { items: Product[]; title: string }) {
  const { cart, setCart } = useShopping();
  const [added, setAdded] = useState(false);
  const original = items.reduce((sum, item) => sum + item.price, 0);
  const price = Math.round(original * 0.85);
  function addBundle() {
    let next = cart;
    items.forEach((item) => {
      next = addItem(next, {
        juice: item,
        size: "M",
        quantity: 1,
        unitPrice: Math.round(unitPrice(item, "M") * 0.85),
      });
    });
    setCart(next);
    setAdded(true);
  }
  return (
    <article className="bundle-card">
      <div className="bundle-images">
        {items.map((item) => (
          <span key={item.id} className={`tone-${item.tone}`}>
            <SafeImage src={item.image} alt={item.name} width={160} height={160} loading="lazy" />
          </span>
        ))}
      </div>
      <span className="bundle-tag">BUY 2+ · SAVE 15%</span>
      <h3>{title}</h3>
      <p>{items.map((item) => item.short).join(" + ")}</p>
      <div>
        <span>
          <strong>{price} ETB</strong>
          <del>{original} ETB</del>
        </span>
        <button onClick={addBundle} className={added ? "added" : ""}>
          {added ? (
            <>
              <Check size={16} />
              Added
            </>
          ) : (
            <>
              <Plus size={16} />
              Add bundle
            </>
          )}
        </button>
      </div>
    </article>
  );
}

export function Homepage() {
  const { products, vendors } = useCatalog();
  const { followedStores, toggleFollow } = useShopping();
  const search = useSearch({ from: "/" });
  const navigate = useNavigate({ from: "/" });
  const rank = ["all", "Ethiopian", "Burgers", "Juices"].includes(search.rank ?? "") ? search.rank! : "all";
  const ranked = products
    .filter((product) => rank === "all" || product.category === rank)
    .toSorted((a, b) => b.sold - a.sold)
    .slice(0, 3);
  const morePicks = moreToLovePicks(products);
  const mainRef = useRef<HTMLElement>(null);
  useScrollReveal(mainRef);
  return (
    <MarketplaceShell>
      <main className="market-main" ref={mainRef}>
        <div className="hero-layout">
          <HeroCarousel />
          <aside className="hero-side-cards">
            <Link to="/menu" search={{ category: "new" }} className="welcome-card">
              <span className="eyebrow">WELCOME TO GEBETA</span>
              <h2>
                Find something
                <br />
                <em>good today.</em>
              </h2>
              <p>New tastes from local stores.</p>
              <span>
                Discover new arrivals <ArrowRight size={17} />
              </span>
              <Sparkles size={48} />
            </Link>
            <Link to="/" hash="flash-deals" className="mini-coupon">
              <TicketPercent size={27} />
              <span>
                <small>TODAY’S LITTLE EXTRA</small>
                <strong>Deals worth craving.</strong>
                <b>
                  See flash deals <ArrowRight size={14} />
                </b>
              </span>
            </Link>
          </aside>
        </div>

        <section className="deal-channels" aria-label="Deal channels" data-reveal>
          {dealChannels.map(({ label, icon: Icon, tone, ...link }) => (
            <Link key={label} {...link}>
              <span className={`channel-icon ${tone}`}>
                <Icon size={25} />
              </span>
              <strong>{label}</strong>
            </Link>
          ))}
        </section>
        <Coupons />
        <FlashDeals />

        <section className="market-section category-market-section">
          <SectionHeading eyebrow="FROM INJERA TO ESPRESSO" title="Shop by category" action="View everything" to="/menu" />
          <div className="market-category-grid" data-reveal-group>
            {categories.map((category) => {
              const Icon = categoryIcons[category.name];
              return (
                <Link key={category.name} to="/menu" search={{ category: category.name }}>
                  <span>
                    <Icon size={29} />
                  </span>
                  <strong>{category.name}</strong>
                  <small>{products.filter((product) => product.category === category.name).length} picks</small>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="market-section ranked-section">
          <SectionHeading eyebrow="ADDIS IS ORDERING" title="Top ranked right now" action="See top rated" to="/menu" />
          <div className="rank-tabs" role="tablist" aria-label="Top ranked category" data-reveal>
            {["all", "Ethiopian", "Burgers", "Juices"].map((tab) => (
              <button
                role="tab"
                aria-selected={rank === tab}
                className={rank === tab ? "active" : ""}
                key={tab}
                onClick={() =>
                  void navigate({
                    search: (previous) => ({ ...previous, rank: tab === "all" ? undefined : tab }),
                    replace: true,
                    resetScroll: false,
                  })
                }
              >
                {tab === "all" ? "All picks" : tab}
              </button>
            ))}
          </div>
          <div className="ranked-grid" data-reveal-group>
            {ranked.map((product, index) => (
              <ProductCard key={product.id} product={product} rank={index + 1} compact />
            ))}
          </div>
        </section>

        <section className="market-section stores-section">
          <SectionHeading eyebrow="LOCAL KITCHENS. BIG FLAVOUR." title="Featured stores" action="Explore all stores" to="/shops" />
          <div className="featured-store-grid" data-reveal-group>
            {vendors.slice(0, 3).map((vendor) => {
              const items = products.filter((product) => product.vendorId === vendor.id).slice(0, 3);
              const followed = followedStores.includes(vendor.id);
              return (
                <article className={`featured-store store-${vendor.tone}`} key={vendor.id}>
                  <div className="store-cover">
                    <span className="store-badge">{vendor.badge}</span>
                    <VendorCover vendor={vendor} />
                    <span className="cover-avatar">{vendor.initials}</span>
                  </div>
                  <div className="store-info">
                    <span className={`store-initial ${vendor.tone}`}>{vendor.initials}</span>
                    <div>
                      <Link to="/shop/$id" params={{ id: vendor.id }}>
                        <h3>{vendor.name}</h3>
                      </Link>
                      <p>{vendor.category}</p>
                    </div>
                  </div>
                  <div className="store-metrics">
                    <span>
                      <Star size={13} fill="currentColor" />
                      {vendor.rating}
                    </span>
                    <span>
                      <Users size={13} />
                      {vendor.followers}
                    </span>
                    <span>
                      <Clock3 size={13} />
                      {vendor.deliveryTime}
                    </span>
                  </div>
                  <div className="store-thumbnails">
                    {items.map((item) => (
                      <Link key={item.id} to="/product/$id" params={{ id: item.id }}>
                        <SafeImage src={item.image} alt={item.name} width={90} height={90} loading="lazy" />
                        <span className="store-dish-chip">{item.name}</span>
                      </Link>
                    ))}
                  </div>
                  <div className="store-actions">
                    <Link to="/shop/$id" params={{ id: vendor.id }}>
                      Visit store <ArrowRight size={15} />
                    </Link>
                    <button className={followed ? "following" : ""} onClick={() => toggleFollow(vendor.id)}>
                      <Heart size={15} fill={followed ? "currentColor" : "none"} />
                      {followed ? "Following" : "Follow"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="market-section" id="bundles">
          <SectionHeading eyebrow="BETTER TOGETHER" title="Bundle deals" action="Build your order" to="/menu" />
          <div className="bundle-grid" data-reveal-group>
            <BundleCard title="Fresh duo" items={[products[0]!, products[1]!]} />
            <BundleCard title="Burger night" items={[products[3]!, products[9]!]} />
            <BundleCard title="Coffee & something sweet" items={[products[10]!, products[12]!]} />
          </div>
        </section>

        <section className="market-section new-section">
          <SectionHeading eyebrow="JUST LANDED ON GEBETA" title="New arrivals" action="Shop new" to="/menu" />
          <div className="market-product-grid four" data-reveal-group>
            {products
              .filter((product) => product.isNew)
              .slice(0, 4)
              .map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
          </div>
        </section>

        <section className="market-section more-section">
          <SectionHeading eyebrow="PICKED FROM EVERY CORNER" title="More to love" />
          <div className="more-feed" data-reveal-group>
            {morePicks.map((product) => (
              <ProductCard key={product.id} product={product} compact />
            ))}
          </div>
          <div className="feed-end" data-reveal>
            <Link to="/menu" className="more-menu-link">
              See the full menu <ArrowRight size={17} />
            </Link>
          </div>
        </section>
        <SellStrip />
        <TrustBar />
        <Link to="/orders" className="home-delivery-banner" data-reveal>
          <div>
            <span className="eyebrow">FROM THE STORE TO YOUR DOOR</span>
            <h2>
              Your order has a<br />
              <em>way home.</em>
            </h2>
            <p>Follow each step with the Gebeta delivery team.</p>
            <span>
              Track your order <ArrowRight size={18} />
            </span>
          </div>
          <SafeImage src={rider} alt="Gebeta delivery rider on a violet scooter" width={768} height={768} loading="lazy" />
        </Link>
      </main>
    </MarketplaceShell>
  );
}
