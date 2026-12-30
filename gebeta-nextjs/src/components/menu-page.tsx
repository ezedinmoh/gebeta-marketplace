"use client";
import { SafeImage } from "./safe-image";
import { useCatalog } from "./catalog-store";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearch } from "@/lib/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Clock3,
  Coffee,
  Grid2X2,
  Leaf,
  List,
  PackageOpen,
  Search,
  ShoppingBasket,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store,
  Utensils,
  WandSparkles,
  X,
} from "lucide-react";
import { categories, type Product } from "@/lib/catalog";
import { activeFilterCount, filterProducts, selectSavedProducts } from "@/lib/marketplace-filters";
import { addItem, unitPrice } from "@/lib/juices";
import { MarketModal, MarketplaceShell, ProductCard } from "./marketplace";
import { useShopping } from "./shopping-store";

type MenuPatch = {
  q?: string | undefined;
  category?: string | undefined;
  collection?: string | undefined;
  sort?: string | undefined;
  view?: string | undefined;
  max?: number | undefined;
  rating?: number | undefined;
  time?: number | undefined;
  free?: string | undefined;
  fasting?: string | undefined;
  store?: string | undefined;
};

const collections = [
  { id: "foods", name: "Foods", icon: Utensils, text: "Burgers, pizza & Ethiopian" },
  { id: "drinks", name: "Drinks", icon: Coffee, text: "Juices, coffee & smoothies" },
  { id: "fasting", name: "Fasting", icon: Leaf, text: "Plant-based favourites" },
  { id: "groceries", name: "Groceries", icon: ShoppingBasket, text: "Everyday essentials" },
] as const;

export function MenuPage() {
  const { products, vendors, getVendor } = useCatalog();
  const search = useSearch({ from: "/menu" });
  const navigate = useNavigate({ from: "/menu" });
  const { cart, setCart, favorites } = useShopping();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [quickView, setQuickView] = useState<Product | null>(null);
  const [quickAdded, setQuickAdded] = useState(false);
  const [visible, setVisible] = useState(8);
  const [loading, setLoading] = useState(false);
  const [guideCategory, setGuideCategory] = useState("all");
  const [guideBudget, setGuideBudget] = useState(500);
  const [guideTime, setGuideTime] = useState(45);
  const [guideFasting, setGuideFasting] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  const filters = useMemo(
    () => ({
      q: search.q,
      category: search.category,
      collection: search.collection,
      sort: search.sort,
      max: search.max,
      rating: search.rating,
      time: search.time,
      free: search.free,
      fasting: search.fasting,
      store: search.store,
    }),
    [search],
  );
  const filtered = useMemo(
    () => filterProducts(filters, selectSavedProducts(products, favorites, search.saved), vendors),
    [filters, products, vendors, search.saved, favorites],
  );
  const signature = JSON.stringify(filters);
  const filterCount = activeFilterCount(filters);
  const view = search.view === "list" ? "list" : "grid";
  const sort = ["popular", "price-low", "price-high", "fastest", "rating", "newest"].includes(search.sort ?? "") ? search.sort! : "popular";
  const currentCategory = search.category ?? "all";

  function update(patch: MenuPatch) {
    void navigate({
      to: "/menu",
      search: (previous) => ({ ...previous, ...patch }),
      replace: true,
      resetScroll: false,
    });
  }
  function clearAll() {
    void navigate({ to: "/menu", search: {}, replace: true, resetScroll: false });
  }
  useEffect(() => {
    setVisible(8);
    setLoading(false);
  }, [signature]);
  useEffect(() => {
    const element = loadMoreRef.current;
    if (!element || visible >= filtered.length) return;
    let timer: number | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        setLoading(true);
        timer = window.setTimeout(() => {
          setVisible((value) => Math.min(filtered.length, value + 6));
          setLoading(false);
        }, 450);
        observer.disconnect();
      },
      { rootMargin: "160px" },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      if (timer) window.clearTimeout(timer);
    };
  }, [visible, filtered.length]);

  function addQuickView() {
    if (!quickView) return;
    setCart(
      addItem(cart, {
        juice: quickView,
        size: "M",
        quantity: 1,
        unitPrice: unitPrice(quickView, "M"),
      }),
    );
    setQuickAdded(true);
  }
  const activePills = [
    search.max ? { key: "max", label: `Under ${search.max} ETB` } : null,
    search.rating ? { key: "rating", label: `${search.rating}+ stars` } : null,
    search.time ? { key: "time", label: `Within ${search.time} min` } : null,
    search.free === "1" ? { key: "free", label: "Free delivery" } : null,
    search.fasting === "1" ? { key: "fasting", label: "Fasting" } : null,
    search.store ? { key: "store", label: getVendor(search.store)?.name ?? "Store" } : null,
  ].filter((pill): pill is { key: keyof MenuPatch; label: string } => Boolean(pill));

  return (
    <MarketplaceShell>
      <main className="menu-page-main">
        <section className="menu-heading">
          <div>
            <span className="eyebrow">THE WHOLE MARKETPLACE</span>
            <h1>
              Shop the menu<em>.</em>
            </h1>
            <p aria-live="polite">
              <strong>{filtered.length} results</strong> · prices in Birr · from independent Addis stores
            </p>
          </div>
          <button className="help-choose" onClick={() => setGuideOpen(true)}>
            <WandSparkles size={20} />
            <span>
              <strong>Help me choose</strong>
              <small>Answer a few quick questions</small>
            </span>
            <ChevronRight size={18} />
          </button>
        </section>

        <label className="menu-smart-search">
          <Search size={22} />
          <input
            aria-label="Search the full menu"
            placeholder="Try ‘fasting’, ‘burger’, ‘macchiato’ or a store name"
            value={search.q ?? ""}
            onChange={(event) => update({ q: event.target.value || undefined })}
          />
          {search.q && (
            <button aria-label="Clear menu search" onClick={() => update({ q: undefined })}>
              <X size={18} />
            </button>
          )}
          <span>Smart search</span>
        </label>

        <div className="menu-category-scroll" aria-label="Filter by category">
          <button className={currentCategory === "all" ? "active" : ""} onClick={() => update({ category: undefined })}>
            All
          </button>
          {categories.map((category) => (
            <button
              key={category.name}
              className={currentCategory.toLowerCase() === category.name.toLowerCase() ? "active" : ""}
              onClick={() => update({ category: category.name })}
            >
              {category.name}
            </button>
          ))}
        </div>

        <section className="collection-tiles" aria-label="Shop collections">
          {collections.map(({ id, name, icon: Icon, text }) => {
            const count = filterProducts({ collection: id }, products, vendors).length;
            return (
              <button
                key={id}
                className={search.collection === id ? "active" : ""}
                onClick={() => update({ collection: search.collection === id ? undefined : id })}
              >
                <span>
                  <Icon size={27} />
                </span>
                <div>
                  <strong>{name}</strong>
                  <small>{text}</small>
                  <b>{count} picks</b>
                </div>
                <ChevronRight size={18} />
              </button>
            );
          })}
        </section>

        <div className="menu-toolbar">
          <button className="filter-trigger" onClick={() => setFiltersOpen(true)}>
            <SlidersHorizontal size={18} />
            Filters{filterCount > 0 && <span>{filterCount}</span>}
          </button>
          <label className="sort-control">
            <span>Sort:</span>
            <select aria-label="Sort products" value={sort} onChange={(event) => update({ sort: event.target.value })}>
              <option value="popular">Most popular</option>
              <option value="price-low">Price: low to high</option>
              <option value="price-high">Price: high to low</option>
              <option value="fastest">Fastest delivery</option>
              <option value="rating">Top rated</option>
              <option value="newest">Newest</option>
            </select>
          </label>
          <div className="view-toggle" aria-label="Product layout">
            <button
              aria-label="Grid view"
              aria-pressed={view === "grid"}
              className={view === "grid" ? "active" : ""}
              onClick={() => update({ view: undefined })}
            >
              <Grid2X2 size={18} />
            </button>
            <button aria-label="List view" aria-pressed={view === "list"} className={view === "list" ? "active" : ""} onClick={() => update({ view: "list" })}>
              <List size={19} />
            </button>
          </div>
        </div>

        {(activePills.length > 0 || search.collection || search.q) && (
          <div className="active-filter-pills">
            {search.q && (
              <button onClick={() => update({ q: undefined })}>
                “{search.q}”<X size={13} />
              </button>
            )}
            {search.collection && (
              <button onClick={() => update({ collection: undefined })}>
                {search.collection}
                <X size={13} />
              </button>
            )}
            {activePills.map((pill) => (
              <button key={pill.key} onClick={() => update({ [pill.key]: undefined })}>
                {pill.label}
                <X size={13} />
              </button>
            ))}
            <button className="clear-filters" onClick={clearAll}>
              Clear all
            </button>
          </div>
        )}

        {filtered.length ? (
          <>
            <motion.div layout className={`menu-product-grid ${view === "list" ? "list-view" : ""}`}>
              <AnimatePresence mode="popLayout">
                {filtered.slice(0, visible).map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onQuickView={(item) => {
                      setQuickView(item);
                      setQuickAdded(false);
                    }}
                  />
                ))}
              </AnimatePresence>
            </motion.div>
            {loading && (
              <div className={`menu-product-grid ${view === "list" ? "list-view" : ""}`} aria-label="Loading more products">
                {[1, 2, 3].map((item) => (
                  <div className="product-skeleton" key={item}>
                    <span />
                    <i />
                    <i />
                    <i />
                  </div>
                ))}
              </div>
            )}
            <div ref={loadMoreRef} className="menu-load-more">
              {visible < filtered.length ? (
                <button
                  onClick={() => {
                    setLoading(true);
                    window.setTimeout(() => {
                      setVisible((value) => Math.min(filtered.length, value + 6));
                      setLoading(false);
                    }, 450);
                  }}
                >
                  {loading ? "Finding more good things…" : "Load more products"}
                  <ArrowRight size={17} />
                </button>
              ) : (
                <span>{filtered.length} picks, all in one place.</span>
              )}
            </div>
          </>
        ) : (
          <div className="menu-empty">
            <Search size={38} />
            <h2>No good matches yet.</h2>
            <p>Try another craving or clear your filters to see the whole marketplace.</p>
            <button className="market-primary" onClick={clearAll}>
              Show all products <ArrowRight size={17} />
            </button>
          </div>
        )}
      </main>

      <AnimatePresence>
        {filtersOpen && (
          <MarketModal title="Filter the menu" onClose={() => setFiltersOpen(false)} icon={<SlidersHorizontal size={26} />} className="filters-modal">
            <div className="filter-group">
              <strong>Price</strong>
              <div className="filter-options">
                {[
                  { label: "Any price", value: 0 },
                  { label: "Under 200 ETB", value: 200 },
                  { label: "Under 400 ETB", value: 400 },
                  { label: "Under 600 ETB", value: 600 },
                ].map((option) => (
                  <button
                    key={option.value}
                    className={(search.max ?? 0) === option.value ? "active" : ""}
                    onClick={() => update({ max: option.value || undefined })}
                  >
                    {option.label}
                    {(search.max ?? 0) === option.value && <Check size={15} />}
                  </button>
                ))}
              </div>
            </div>
            <div className="filter-group">
              <strong>Rating</strong>
              <div className="filter-options">
                {[0, 4.5, 4.8].map((rating) => (
                  <button key={rating} className={(search.rating ?? 0) === rating ? "active" : ""} onClick={() => update({ rating: rating || undefined })}>
                    {rating ? (
                      <>
                        <Star size={14} />
                        {rating} & up
                      </>
                    ) : (
                      "Any rating"
                    )}
                  </button>
                ))}
              </div>
            </div>
            <div className="filter-group">
              <strong>Delivery time</strong>
              <div className="filter-options">
                {[0, 20, 30, 40].map((time) => (
                  <button key={time} className={(search.time ?? 0) === time ? "active" : ""} onClick={() => update({ time: time || undefined })}>
                    {time ? (
                      <>
                        <Clock3 size={14} />
                        Within {time} min
                      </>
                    ) : (
                      "Any time"
                    )}
                  </button>
                ))}
              </div>
            </div>
            <div className="filter-group">
              <strong>Good to know</strong>
              <label className="check-filter">
                <input type="checkbox" checked={search.free === "1"} onChange={(event) => update({ free: event.target.checked ? "1" : undefined })} />
                Free delivery
              </label>
              <label className="check-filter">
                <input type="checkbox" checked={search.fasting === "1"} onChange={(event) => update({ fasting: event.target.checked ? "1" : undefined })} />
                Fasting friendly
              </label>
            </div>
            <label className="modal-field">
              Store
              <select value={search.store ?? ""} onChange={(event) => update({ store: event.target.value || undefined })}>
                <option value="">All stores</option>
                {vendors.map((vendor) => (
                  <option value={vendor.id} key={vendor.id}>
                    {vendor.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="market-primary" onClick={() => setFiltersOpen(false)}>
              Show {filtered.length} results <ArrowRight size={17} />
            </button>
          </MarketModal>
        )}
        {guideOpen && (
          <MarketModal title="Let’s find your flavour." onClose={() => setGuideOpen(false)} icon={<WandSparkles size={27} />} className="guide-modal">
            <p>Tell us what sounds good. We’ll set up the menu for you.</p>
            <div className="guide-step">
              <span>01</span>
              <div>
                <strong>What are you craving?</strong>
                <div className="guide-choices">
                  {["all", "Ethiopian", "Burgers", "Pizza", "Juices", "Coffee"].map((category) => (
                    <button className={guideCategory === category ? "active" : ""} key={category} onClick={() => setGuideCategory(category)}>
                      {category === "all" ? "Surprise me" : category}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="guide-step">
              <span>02</span>
              <div>
                <strong>What’s your budget?</strong>
                <div className="guide-choices">
                  {[200, 400, 600].map((budget) => (
                    <button className={guideBudget === budget ? "active" : ""} key={budget} onClick={() => setGuideBudget(budget)}>
                      Under {budget} ETB
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="guide-step">
              <span>03</span>
              <div>
                <strong>How soon?</strong>
                <div className="guide-choices">
                  {[20, 30, 45].map((time) => (
                    <button className={guideTime === time ? "active" : ""} key={time} onClick={() => setGuideTime(time)}>
                      {time === 45 ? "No rush" : `${time} min`}
                    </button>
                  ))}
                </div>
                <label className="check-filter">
                  <input type="checkbox" checked={guideFasting} onChange={(event) => setGuideFasting(event.target.checked)} />
                  Fasting options only
                </label>
              </div>
            </div>
            <button
              className="market-primary"
              onClick={() => {
                update({
                  category: guideCategory === "all" ? undefined : guideCategory,
                  max: guideBudget,
                  time: guideTime,
                  fasting: guideFasting ? "1" : undefined,
                  q: undefined,
                  collection: undefined,
                });
                setGuideOpen(false);
              }}
            >
              Show my matches <Sparkles size={17} />
            </button>
          </MarketModal>
        )}
        {quickView && (
          <MarketModal title={quickView.name} onClose={() => setQuickView(null)} className="quick-view-modal">
            <div className={`quick-view-hero tone-${quickView.tone}`}>
              <SafeImage src={quickView.image} alt={quickView.name} width={400} height={400} />
            </div>
            <span className="amharic-name">{quickView.amharic}</span>
            <p>{quickView.description}</p>
            <Link to="/shop/$id" params={{ id: quickView.vendorId }} className="quick-store">
              <Store size={16} />
              {getVendor(quickView.vendorId)?.name}
              <ChevronRight size={15} />
            </Link>
            <div className="quick-meta">
              <span>
                <Star size={15} fill="currentColor" />
                {quickView.rating} ({quickView.reviews})
              </span>
              <span>
                <Clock3 size={15} />
                {quickView.deliveryTime} min
              </span>
            </div>
            <strong className="quick-price">
              {quickView.price} ETB {quickView.originalPrice && <del>{quickView.originalPrice} ETB</del>}
            </strong>
            <button className={`market-primary ${quickAdded ? "added" : ""}`} onClick={addQuickView}>
              {quickAdded ? (
                <>
                  <Check size={18} />
                  Added to cart
                </>
              ) : (
                <>
                  Quick add · {quickView.price} ETB
                  <PackageOpen size={18} />
                </>
              )}
            </button>
            <Link className="quick-detail-link" to="/product/$id" params={{ id: quickView.id }}>
              View & customize <ArrowRight size={16} />
            </Link>
          </MarketModal>
        )}
      </AnimatePresence>
    </MarketplaceShell>
  );
}
