"use client";
import { createPortal } from "react-dom";
import { useAccount } from "./account-store";
import { usePreferences } from "./preferences-store";
import { SafeImage } from "./safe-image";
import { useCatalog } from "./catalog-store";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import { Link, useLocation, useNavigate } from "@/lib/navigation";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import {
  ArrowRight,
  Bike,
  Check,
  ChevronDown,
  ChevronRight,
  Headphones,
  Heart,
  Home,
  ListFilter,
  MapPin,
  Menu as MenuIcon,
  PackageCheck,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Truck,
  UserRound,
  X,
} from "lucide-react";
import { categories} from "@/lib/catalog";

import { useShopping } from "./shopping-store";
import { GebetaLogo } from "./gebeta-logo";
import { discoverySearchEnabled, focusedEntryPage } from "@/lib/checkout-experience";
import { prefersReducedMotion, subscribeScroll } from "@/lib/scroll-motion";
import { usePointerGlow } from "@/hooks/use-pointer-glow";

/** Gebeta’s own menu mark: a serving tray of three lines that folds into a close mark. */
function TrayMenuIcon({ open }: { open: boolean }) {
  return (
    <span className={`tray-menu-icon ${open ? "is-open" : ""}`} aria-hidden="true">
      <i />
      <i />
      <i />
      <b />
    </span>
  );
}

/** Reading progress along the bottom edge of the header, plus a lifted state once scrolled. */
function useHeaderScroll(header: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = header.current;
    if (!element) return;
    let scrolled = false;
    const apply = (y: number, progress: number) => {
      if (y > 12 !== scrolled) {
        scrolled = y > 12;
        element.classList.toggle("is-scrolled", scrolled);
      }
      if (!prefersReducedMotion()) element.style.setProperty("--scroll-progress", progress.toFixed(4));
    };
    const max = document.documentElement.scrollHeight - window.innerHeight;
    apply(window.scrollY, max > 0 ? window.scrollY / max : 0);
    return subscribeScroll(({ y, progress }) => apply(y, progress));
  }, [header]);
}

function SearchBox() {
  const { products, vendors, getVendor } = useCatalog();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products.filter((product) => `${product.name} ${product.amharic} ${product.ingredient}`.toLowerCase().includes(q)).slice(0, 4);
  }, [query, products]);
  const storeSuggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return vendors.filter((vendor) => vendor.name.toLowerCase().includes(q)).slice(0, 2);
  }, [query, vendors]);
  function submit(event: FormEvent) {
    event.preventDefault();
    setOpen(false);
    void navigate({ to: "/menu", search: query.trim() ? { q: query.trim() } : {} });
  }
  return (
    <div className="global-search-wrap" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <form className="global-search" onSubmit={submit} role="search">
        <Search size={20} aria-hidden="true" />
        <input
          aria-label="Search food, drinks and stores"
          placeholder="Search food, drinks and stores"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
        />
        {query && (
          <button type="button" aria-label="Clear marketplace search" onClick={() => setQuery("")}>
            <X size={17} />
          </button>
        )}
        <button className="search-submit" type="submit">
          Search
        </button>
      </form>
      <AnimatePresence>
        {open && query.trim() && (
          <motion.div className="search-suggestions" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
            <span className="suggestion-label">PRODUCTS & STORES</span>
            {suggestions.map((product) => (
              <Link key={product.id} to="/product/$id" params={{ id: product.id }} onClick={() => setOpen(false)}>
                <SafeImage src={product.image} alt="" width={48} height={48} />
                <span>
                  <strong>{product.name}</strong>
                  <small>{getVendor(product.vendorId)?.name}</small>
                </span>
                <b>{product.price} ETB</b>
              </Link>
            ))}
            {storeSuggestions.map((vendor) => (
              <Link key={vendor.id} to="/shop/$id" params={{ id: vendor.id }} onClick={() => setOpen(false)}>
                <span className={`store-initial ${vendor.tone}`}>{vendor.initials}</span>
                <span>
                  <strong>{vendor.name}</strong>
                  <small>{vendor.category}</small>
                </span>
                <Store size={17} />
              </Link>
            ))}
            {!suggestions.length && !storeSuggestions.length && (
              <button type="button" onClick={submit}>
                Search all of Gebeta for “{query}” <ArrowRight size={16} />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function MarketplaceHeader({ search }: { search?: boolean | undefined } = {}) {
  const { cart } = useShopping();
  const location = useLocation();
  const replayNavigate = useNavigate();
  const { user, name, phone, signOut } = useAccount();
  const { preferences, update } = usePreferences();
  const [supportOpen, setSupportOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [landmark, setLandmark] = useState(preferences.landmark);
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  const headerRef = useRef<HTMLElement>(null);
  const hidden = focusedEntryPage(location.pathname);
  useHeaderScroll(headerRef);
  if (hidden) return null;
  return (
    <>
      <header ref={headerRef} className={`market-header ${(search ?? discoverySearchEnabled(location.pathname)) ? "" : "market-header-no-search"}`}>
        <div className="market-header-inner">
          <GebetaLogo linked className="marketplace-brand" ride="once" />
          <button className="all-categories-button" onClick={() => setMegaOpen((value) => !value)} aria-expanded={megaOpen}>
            <MenuIcon size={19} /> All categories <ChevronDown size={15} />
          </button>
          <button className="more-menu-trigger" onClick={() => setMoreOpen((value) => !value)} aria-expanded={moreOpen}>
            <MenuIcon size={18} />
            More
            <ChevronDown size={14} />
          </button>
          {(search ?? discoverySearchEnabled(location.pathname)) && <SearchBox />}
          <nav className="market-top-links" aria-label="Marketplace navigation">
            <Link to="/shops" className={location.pathname === "/shops" ? "active" : ""}>
              Stores
            </Link>
            <Link to="/sell" className={location.pathname === "/sell" ? "active" : ""}>
              Sell on Gebeta
            </Link>
          </nav>
          <button className="market-location" onClick={() => setLocationOpen(true)}>
            <MapPin size={20} />
            <span>
              <small>Deliver to</small>
              <strong>{preferences.location}</strong>
            </span>
            <ChevronDown size={14} />
          </button>
          <button
            className="language-toggle"
            aria-label="Show Amharic product names"
            aria-pressed={preferences.language === "AM"}
            onClick={() => update({ language: preferences.language === "EN" ? "AM" : "EN" })}
          >
            <span className={preferences.language === "AM" ? "selected-language" : ""}>AM</span>
            <i /> <span className={preferences.language === "EN" ? "selected-language" : ""}>EN</span>
          </button>
          <Link to="/cart" data-cart-icon className="header-icon market-bag" aria-label={`Open cart, ${count} items`}>
            <motion.span className="bag-icon" key={`bag-${count}`} initial={{ y: 0 }} animate={{ y: [0, -5, 0] }} transition={{ duration: 0.35 }}>
              <ShoppingBag size={23} />
            </motion.span>
            {count > 0 && (
              <motion.span key={count} initial={{ scale: 0.5 }} animate={{ scale: 1 }}>
                {count}
              </motion.span>
            )}
          </Link>
          <button className="header-icon menu-trigger" aria-label="Open menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
            <TrayMenuIcon open={menuOpen} />
            <span className="menu-trigger-label">Menu</span>
          </button>
        </div>
        <span className="header-scroll-progress" aria-hidden="true" />
        <AnimatePresence>
          {moreOpen && (
            <MarketModal title="More from Gebeta" className="account-menu" onClose={() => setMoreOpen(false)}>
              <nav aria-label="More marketplace links">
                <button
                  onClick={() => {
                    setMoreOpen(false);
                    setMegaOpen(true);
                  }}
                >
                  <MenuIcon size={19} />
                  All categories
                </button>
                <Link to="/shops" onClick={() => setMoreOpen(false)}>
                  <Store size={19} />
                  Stores
                </Link>
                <Link to="/sell" onClick={() => setMoreOpen(false)}>
                  <Sparkles size={19} />
                  Sell on Gebeta
                </Link>
              </nav>
            </MarketModal>
          )}
          {menuOpen && (
            <MarketModal title="Your Gebeta" className="account-menu" onClose={() => setMenuOpen(false)}>
              <div className="menu-profile">
                <span className="menu-avatar">
                  <UserRound size={26} />
                </span>
                <div>
                  <strong>{user ? name || "Food lover" : "Welcome to Gebeta"}</strong>
                  <small>{user ? phone || user.email : "Good food is closer than ever."}</small>
                </div>
              </div>
              {!user && (
                <Link to="/login" className="market-primary" onClick={() => setMenuOpen(false)}>
                  Log in / Create account <ArrowRight size={17} />
                </Link>
              )}
              <nav aria-label="Account menu links">
                <Link to="/orders" onClick={() => setMenuOpen(false)}>
                  <PackageCheck size={19} />
                  My orders
                </Link>
                <Link to="/track" onClick={() => setMenuOpen(false)}>
                  <Truck size={19} />
                  Track order
                </Link>
                <Link to="/menu" search={{ saved: "1" }} onClick={() => setMenuOpen(false)}>
                  <Heart size={19} />
                  Favourites
                </Link>
                <Link to="/profile/manage" onClick={() => setMenuOpen(false)}>
                  <UserRound size={19} />
                  Profile Management
                </Link>
                <Link to="/sell" onClick={() => setMenuOpen(false)}>
                  <Store size={19} />
                  Sell on Gebeta
                </Link>
                <Link to="/sell" onClick={() => setMenuOpen(false)}>
                  <Bike size={19} />
                  Become a delivery partner
                </Link>
                <button
                  onClick={() => {
                    update({ onboardingComplete: false });
                    setMenuOpen(false);
                    void replayNavigate({ to: "/welcome" });
                  }}
                >
                  <Sparkles size={19} />
                  Replay Intro &amp; Tour
                </button>
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    setSupportOpen(true);
                  }}
                >
                  <Headphones size={19} />
                  Help & support
                </button>
                <div className="menu-legal">
                  <Link to="/terms">Terms</Link>
                  <Link to="/privacy">Privacy</Link>
                </div>
                {user && (
                  <button
                    onClick={() => {
                      void signOut();
                      setMenuOpen(false);
                    }}
                  >
                    <ArrowRight size={19} />
                    Log out
                  </button>
                )}
              </nav>
            </MarketModal>
          )}
          {supportOpen && (
            <MarketModal title="Help & support" onClose={() => setSupportOpen(false)} icon={<Headphones size={28} />}>
              <p>For delivery updates, open your orders. You can review your account details and payment choices before placing an order.</p>
              <Link className="market-primary" to="/track" onClick={() => setSupportOpen(false)}>
                Track an order
              </Link>
              <Link to="/terms">Read customer terms</Link>
            </MarketModal>
          )}

          {megaOpen && (
            <motion.div className="category-mega" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
              <div>
                <span className="eyebrow">EXPLORE GEBETA</span>
                <h2>What are you craving?</h2>
              </div>
              <div className="mega-category-grid">
                {categories.map((category) => (
                  <Link key={category.name} to="/menu" search={{ category: category.name }} onClick={() => setMegaOpen(false)}>
                    {category.name}
                    <ChevronRight size={15} />
                  </Link>
                ))}
              </div>
              <Link to="/menu" className="mega-view-all" onClick={() => setMegaOpen(false)}>
                Browse everything <ArrowRight size={17} />
              </Link>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
      <AnimatePresence>
        {locationOpen && (
          <MarketModal title="Fresh to your doorstep." onClose={() => setLocationOpen(false)} icon={<MapPin size={28} />}>
            <p>We’re delivering across Bole, Addis Ababa. Add a landmark for this visit.</p>
            <label className="modal-field">
              Delivery landmark
              <input autoFocus placeholder="Building, street or nearby landmark" value={landmark} onChange={(e) => setLandmark(e.target.value)} />
            </label>
            <small>We’ll use this landmark as your checkout address.</small>
            <button
              className="market-primary"
              disabled={landmark.trim().length < 5}
              onClick={() => {
                update({ landmark: landmark.trim(), location: `${landmark.trim()}, Addis Ababa` });
                setLocationOpen(false);
              }}
            >
              Confirm location <Check size={18} />
            </button>
          </MarketModal>
        )}
      </AnimatePresence>
    </>
  );
}

export function MarketModal({
  title,
  onClose,
  icon,
  children,
  className = "",
}: {
  title: string;
  onClose: () => void;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const dialogRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    function keydown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
      if (event.key !== "Tab") return;
      const nodes = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>("button:not([disabled]),a[href],input,select,textarea") ?? []);
      const first = nodes[0],
        last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    document.addEventListener("keydown", keydown);
    return () => {
      document.body.style.overflow = oldOverflow;
      document.removeEventListener("keydown", keydown);
      previous?.focus();
    };
  }, [onClose]);
  return createPortal(
    <motion.div className="gebeta-page market-modal-overlay" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.section
        ref={dialogRef}
        className={`market-modal ${className}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.98 }}
        transition={{ type: "spring", stiffness: 350, damping: 32 }}
      >
        <button className="modal-x" aria-label={`Close ${title}`} onClick={onClose}>
          <X size={21} />
        </button>
        {icon && <span className="modal-icon">{icon}</span>}
        <h2>{title}</h2>
        {children}
      </motion.section>
    </motion.div>,
    document.body,
  );
}

export function activeBottomItem(pathname: string) {
  if (pathname.startsWith("/profile")) return "Profile";
  if (pathname === "/") return "Home";
  if (/^\/(menu|product)(\/|$)/.test(pathname)) return "Menu";
  if (/^\/(shops|shop)(\/|$)/.test(pathname)) return "Stores";
  if (/^\/(cart|bag|checkout)(\/|$)/.test(pathname)) return "Cart";
  if (/^\/(orders|order-placed|track)(\/|$)/.test(pathname)) return "Orders";
  return null;
}

export function MobileMarketNav() {
  const { cart } = useShopping();
  const location = useLocation();
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  if (focusedEntryPage(location.pathname) || location.pathname.startsWith("/dashboard")) return null;
  const items = [
    { to: "/", label: "Home", icon: Home },
    { to: "/menu", label: "Menu", icon: ListFilter },
    { to: "/shops", label: "Stores", icon: Store },
    { to: "/cart", label: "Cart", icon: ShoppingBag },
    { to: "/orders", label: "Orders", icon: PackageCheck },
    { to: "/profile", label: "Profile", icon: UserRound },
  ] as const;
  return (
    <nav className="mobile-market-nav" aria-label="Bottom navigation">
      {items.map((item) => {
        const active = activeBottomItem(location.pathname) === item.label;
        const Icon = item.icon;
        return (
          <Link key={item.to} to={item.to} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
            <span>
              <Icon size={21} />
              {item.label === "Cart" && count > 0 && <i>{count}</i>}
            </span>
            <small>{item.label}</small>
          </Link>
        );
      })}
    </nav>
  );
}

export function MarketplaceFooter() {
  return (
    <footer className="market-footer">
      <div className="footer-main">
        <div className="footer-brand">
          <GebetaLogo variant="white" linked className="marketplace-brand" />
          <p>Addis eats here. Discover independent food and drink stores, order in a few taps, and let our delivery team bring it to you.</p>
          <span>MADE FOR ADDIS ABABA.</span>
        </div>
        <div>
          <strong>Discover</strong>
          <Link to="/menu">Shop the menu</Link>
          <Link to="/shops">All stores</Link>
          <Link to="/menu" search={{ category: "new" }}>
            New arrivals
          </Link>
          <Link to="/menu" search={{ category: "top-rated" }}>
            Top rated
          </Link>
        </div>
        <div>
          <strong>For business</strong>
          <Link to="/sell">Sell on Gebeta</Link>
          <Link to="/sell">Delivery partnership</Link>
          <Link to="/seller">Seller dashboard</Link>
          <Link to="/delivery">Delivery team</Link>
          <Link to="/profile/manage">My account</Link>
        </div>
        <div>
          <strong>Help</strong>
          <Link to="/track">Track an order</Link>
          <Link to="/cart">Your cart</Link>
          <span>Support information</span>
          <span>Bole, Addis Ababa</span>
        </div>
        <div className="app-badges">
          <strong>Gebeta on the go</strong>
          <button disabled>iOS app · Soon</button>
          <button disabled>Android app · Soon</button>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2026 Gebeta Marketplace</span>
        <div className="payment-badges">
          <b>telebirr</b>
          <b>CBE Birr</b>
          <b>Bank transfer</b>
        </div>
        <span>Review your order before confirming</span>
      </div>
    </footer>
  );
}

export function MarketplaceShell({
  children,
  footer = true,
  header = true,
  search,
}: {
  children: ReactNode;
  footer?: boolean;
  header?: boolean;
  search?: boolean | undefined;
}) {
  const pageRef = useRef<HTMLDivElement>(null);
  usePointerGlow(pageRef);
  return (
    <MotionConfig reducedMotion="user">
      <div className="gebeta-page" ref={pageRef}>
        {header && <MarketplaceHeader search={search} />}
        {children}
        {footer && <MarketplaceFooter />}
      </div>
    </MotionConfig>
  );
}

export function SectionHeading({ eyebrow, title, action, to }: { eyebrow: string; title: string; action?: string; to?: "/" | "/menu" | "/shops" | "/sell" }) {
  return (
    <div className="market-section-heading" data-reveal>
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h2>
          {title}
          <i>.</i>
        </h2>
      </div>
      {action && to && (
        <Link to={to}>
          {action}
          <ArrowRight size={17} />
        </Link>
      )}
    </div>
  );
}


export { ProductCard, TrustBar, SellStrip, marketplaceIcons } from "./marketplace-cards";
