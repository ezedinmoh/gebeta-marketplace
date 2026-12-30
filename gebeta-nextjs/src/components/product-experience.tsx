"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { Link, useNavigate, useRouter } from "@/lib/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, ChevronRight, Clock3, Leaf, ShieldCheck, ShoppingBag, Star } from "lucide-react";
import { formatPrice, productFamily, type Product } from "@/lib/catalog";
import { addItem, unitPrice } from "@/lib/juices";
import { resolveSwipeStep, STANDARD_PRODUCT_SIZE } from "@/lib/product-navigation";
import { recommendationsFor } from "@/lib/commerce";
import { isPreloaded, preloadImage, preloadImages } from "@/lib/image-preload";
import { productBackAction, readProductOrigin } from "@/lib/product-origin";
import { readProductReviews, reviewSummary, type ProductReview } from "@/services/review-service";
import { useCatalog } from "./catalog-store";
import { useShopping } from "./shopping-store";
import { GebetaLogo } from "./gebeta-logo";
import { MarketplaceHeader } from "./marketplace";
import { NutritionRings, PairingsPanel, ReviewsPanel, StoreCard } from "./product-panels";

type Flight = { key: number; x: number; y: number; dx: number; dy: number; image: string };
type ProductStyle = CSSProperties & Record<`--${string}`, string | number>;
type DragState = { pointerId: number; x: number; y: number; time: number; axis: "x" | "y" | null };

import { useAnimatedNumber, QuantitySelector, FamilySwitcher } from "./product-controls";
const enterSpring = { type: "spring", stiffness: 150, damping: 22 } as const;
const artVariants = {
  enter: (direction: number) => ({ opacity: 0, x: 65 * direction, rotate: 5 * direction }),
  center: { opacity: 1, x: 0, rotate: 0, transition: enterSpring },
  exit: (direction: number) => ({
    opacity: 0,
    x: -55 * direction,
    rotate: -5 * direction,
    transition: { duration: 0.16, ease: "easeIn" as const },
  }),
} as const;
const reducedArtVariants = {
  enter: { opacity: 0 },
  center: { opacity: 1, transition: { duration: 0.15 } },
  exit: { opacity: 0, transition: { duration: 0.1 } },
} as const;

function historyIndex(state: unknown): number | null {
  const value = state && typeof state === "object" && "__TSR_index" in state ? state.__TSR_index : null;
  return typeof value === "number" ? value : null;
}

export function ProductExperience({ product: routeProduct }: { product: Product }) {
  const { products, getVendor } = useCatalog();
  const { cart, setCart } = useShopping();
  const navigate = useNavigate();
  const router = useRouter();
  const reduced = useReducedMotion() ?? false;
  // The product on stage changes the moment the customer swipes or taps; the URL follows.
  const [product, setProduct] = useState(routeProduct);
  const pendingId = useRef<string | null>(null);
  const committedSwipe = useRef(false);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [direction, setDirection] = useState(1);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [dragging, setDragging] = useState(false);
  const [inView, setInView] = useState(true);
  const [localReviews, setLocalReviews] = useState<ProductReview[]>(() => readProductReviews(routeProduct.id));
  const drag = useRef<DragState | null>(null);
  const dragged = useRef(false);
  const phoneRef = useRef<HTMLDivElement>(null);
  const vendor = getVendor(product.vendorId);
  const family = useMemo(() => productFamily(product, products), [product, products]);
  const familyIndex = Math.max(
    0,
    family.findIndex((item) => item.id === product.id),
  );
  const summary = reviewSummary(product, localReviews);
  const standardPrice = unitPrice(product, STANDARD_PRODUCT_SIZE);
  const total = standardPrice * quantity;
  const animatedTotal = useAnimatedNumber(total, reduced);
  const pairings = recommendationsFor([{ juice: product, size: STANDARD_PRODUCT_SIZE, quantity: 1, unitPrice: standardPrice }], products, 3);
  const style: ProductStyle = {
    "--product-tint": product.tint,
    "--product-tint-end": product.tintEnd,
    "--product-accent": product.accent,
    "--product-ink": product.ink === "light" ? "#fff9f0" : "#241c29",
  };
  // The drag offset is written straight to the element so a swipe never re-renders the page.
  const setDragOffset = useCallback((offset: number) => {
    phoneRef.current?.style.setProperty("--drag-x", `${offset}px`);
    phoneRef.current?.style.setProperty("--drag-r", `${(offset / 28).toFixed(2)}deg`);
  }, []);

  // Follow the URL when it changes from outside (a pairing link, Back/Forward).
  useEffect(() => {
    if (pendingId.current) {
      if (pendingId.current === routeProduct.id) pendingId.current = null;
      return;
    }
    setProduct((current) => (current.id === routeProduct.id ? current : routeProduct));
  }, [routeProduct]);

  useEffect(() => {
    setQuantity(1);
    setAdded(false);
    setLocalReviews(readProductReviews(product.id));
  }, [product.id]);

  useEffect(() => {
    if (!added) return;
    const timer = window.setTimeout(() => setAdded(false), 1500);
    return () => window.clearTimeout(timer);
  }, [added]);

  useEffect(() => {
    const element = phoneRef.current;
    if (!element || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry?.isIntersecting ?? true), {
      rootMargin: "120px 0px",
      threshold: 0.01,
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (family.length < 2) return;
    const previous = family[(familyIndex - 1 + family.length) % family.length];
    const next = family[(familyIndex + 1) % family.length];
    for (const item of [previous, next]) {
      if (!item) continue;
      void preloadImage(item.image);
      for (const sprite of item.sprites) void preloadImage(sprite);
    }
  }, [family, familyIndex]);

  const releaseDrag = useCallback(() => {
    committedSwipe.current = false;
    setDragOffset(0);
    setDragging(false);
  }, [setDragOffset]);

  const choose = useCallback(
    async (target: Product, nextDirection: number) => {
      if (target.id === product.id) {
        releaseDrag();
        return;
      }
      // Normally already decoded; otherwise wait briefly so the picture is ready when it enters.
      if (!isPreloaded(target.image)) await preloadImages([target.image, ...target.sprites]);
      setDirection(nextDirection);
      setAdded(false);
      if (!committedSwipe.current) setDragOffset(0);
      pendingId.current = target.id;
      setProduct(target);
      // Replace, so Back leaves the product page instead of stepping through products.
      void navigate({
        to: "/product/$id",
        params: { id: target.id },
        resetScroll: false,
        replace: true,
      });
    },
    [navigate, product.id, releaseDrag, setDragOffset],
  );

  const step = useCallback(
    (stepDirection: number) => {
      const next = family[(familyIndex + stepDirection + family.length) % family.length];
      if (next) void choose(next, stepDirection);
      else releaseDrag();
    },
    [choose, family, familyIndex, releaseDrag],
  );

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.matches("input,textarea,select,[contenteditable=true]")) return;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        step(1);
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        step(-1);
      }
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [step]);

  function goBack() {
    const action = productBackAction(readProductOrigin(), historyIndex(router.history.location.state));
    if (action.kind === "history") router.history.back();
    else void router.navigate({ href: action.href, replace: true });
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || family.length < 2) return;
    if ((event.target instanceof HTMLElement ? event.target : event.currentTarget).closest("button,a,input,textarea,select")) return;
    drag.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      time: performance.now(),
      axis: null,
    };
    dragged.current = false;
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - current.x;
    const deltaY = event.clientY - current.y;
    if (!current.axis && Math.max(Math.abs(deltaX), Math.abs(deltaY)) > 7) {
      current.axis = Math.abs(deltaX) > Math.abs(deltaY) * 1.05 ? "x" : "y";
    }
    if (current.axis !== "x") return;
    event.preventDefault();
    if (!dragged.current) {
      dragged.current = true;
      setDragging(true);
      // Capture only once a real horizontal swipe starts, so taps and clicks stay normal.
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    setDragOffset(deltaX * 0.82);
  }

  function finishSwipe(event: ReactPointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - current.x;
    const deltaY = event.clientY - current.y;
    const swipeStep = current.axis === "x" ? resolveSwipeStep(deltaX, deltaY, performance.now() - current.time, event.currentTarget.clientWidth) : 0;
    drag.current = null;
    if (swipeStep && family.length > 1) {
      // Keep the product where the finger left it while it leaves, then reset the track.
      committedSwipe.current = true;
      step(swipeStep);
    } else {
      setDragging(false);
      setDragOffset(0);
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  function addToCart(event?: MouseEvent<HTMLButtonElement>) {
    if (added) return;
    setCart(
      addItem(cart, {
        juice: product,
        size: STANDARD_PRODUCT_SIZE,
        quantity,
        unitPrice: standardPrice,
      }),
    );
    setAdded(true);
    if (event && !reduced) {
      const source = document.querySelector(".phone-v3 .product-image-v3")?.getBoundingClientRect();
      const targets = Array.from(document.querySelectorAll<HTMLElement>("[data-cart-icon]"));
      const target = targets.find((element) => element.getClientRects().length)?.getBoundingClientRect();
      if (source && target) {
        setFlight({
          key: event.timeStamp,
          x: source.left + source.width / 2 - 32,
          y: source.top + source.height / 2 - 32,
          dx: target.left + target.width / 2 - source.left - source.width / 2,
          dy: target.top + target.height / 2 - source.top - source.height / 2,
          image: product.image,
        });
      }
    }
  }

  function orderNow() {
    setCart(
      addItem(cart, {
        juice: product,
        size: STANDARD_PRODUCT_SIZE,
        quantity,
        unitPrice: standardPrice,
      }),
    );
    void navigate({ to: "/checkout" });
  }

  function onReview(review: ProductReview) {
    setLocalReviews((current) => [review, ...current]);
  }

  const actionButtons = (mobile = false) => (
    <div className={mobile ? "product-sticky-actions" : "product-phone-actions"}>
      <button className={`add-cart-v3 ${added ? "added" : ""}`} onClick={addToCart}>
        {added ? (
          <>
            <Check size={17} />
            Added to cart
          </>
        ) : (
          <>
            <ShoppingBag size={16} />
            Add to cart · {formatPrice(animatedTotal)}
          </>
        )}
      </button>
      <button className="order-now-v3" onClick={orderNow}>
        Order Now
        <ArrowRight size={17} />
      </button>
    </div>
  );

  return (
    <div className="product-page-v3" data-ink={product.ink} style={style}>
      <div className="product-market-header">
        <MarketplaceHeader />
      </div>
      <main className="product-stage-v3">
        <aside className="product-context-v3">
          <nav className="product-breadcrumb" aria-label="Breadcrumb">
            <Link to="/menu">Menu</Link>
            <ChevronRight size={14} />
            <span>{product.family}</span>
            <ChevronRight size={14} />
            <span>{product.short}</span>
          </nav>
          <span className="context-eyebrow">
            <i />
            LOCAL STORE. MADE FOR YOU.
          </span>
          <h1>{product.name}</h1>
          <p>{product.description}</p>
          <a className="context-rating" href="#reviews-desktop">
            <Star size={16} fill="currentColor" />
            <strong>{summary.average.toFixed(1)}</strong>
            <span>{summary.count.toLocaleString()} reviews</span>
          </a>
          <StoreCard product={product} vendor={vendor} />
          <FamilySwitcher
            className="family-switcher-context"
            family={family}
            familyIndex={familyIndex}
            currentId={product.id}
            familyName={product.family}
            onChoose={choose}
          />
          <div className="product-trust-v3">
            <span>
              <Leaf size={16} />
              Independent local stores
            </span>
            <span>
              <Clock3 size={16} />
              Tracked to your door
            </span>
          </div>
        </aside>

        <section className="product-phone-column" aria-label="Product configurator">
          <button className="product-back-desktop" aria-label="Back to previous page" onClick={goBack}>
            <ArrowLeft size={20} />
          </button>
          <button className="family-arrow family-arrow-left" aria-label={`Previous ${product.family} product`} onClick={() => step(-1)}>
            <ArrowLeft size={22} />
          </button>
          <div
            ref={phoneRef}
            className="phone-v3"
            data-dragging={dragging ? "true" : "false"}
            data-in-view={inView ? "true" : "false"}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={finishSwipe}
            onPointerCancel={finishSwipe}
            onClickCapture={(event) => {
              if (!dragged.current) return;
              event.preventDefault();
              event.stopPropagation();
              dragged.current = false;
            }}
          >
            <header className="phone-nav-v3">
              <button className="phone-back-v3" aria-label="Back to previous page" onClick={goBack}>
                <ArrowLeft size={19} />
              </button>
              <div className="phone-logo-wrap">
                <GebetaLogo linked symbolOnly className="phone-logo" />
              </div>
              <Link to="/cart" data-cart-icon className="phone-bag-v7" aria-label={`Open cart, ${cart.reduce((sum, item) => sum + item.quantity, 0)} items`}>
                <motion.div key={cart.reduce((sum, item) => sum + item.quantity, 0)} animate={{ y: [0, -5, 0] }} transition={{ duration: 0.35 }}>
                  <ShoppingBag size={22} />
                </motion.div>
                {cart.length > 0 && <span className="phone-bag-count">{cart.reduce((sum, item) => sum + item.quantity, 0)}</span>}
              </Link>
            </header>
            <div
              className="product-visual-v3"
              onPointerMove={(event) => {
                if (reduced || event.pointerType !== "mouse") return;
                const rect = event.currentTarget.getBoundingClientRect();
                event.currentTarget.style.setProperty("--px", `${((event.clientX - rect.left) / rect.width - 0.5) * 14}px`);
                event.currentTarget.style.setProperty("--py", `${((event.clientY - rect.top) / rect.height - 0.5) * 10}px`);
              }}
              onPointerLeave={(event) => {
                event.currentTarget.style.setProperty("--px", "0px");
                event.currentTarget.style.setProperty("--py", "0px");
              }}
            >
              <div className="product-swipe-track">
                {/* Both products are on stage during a change: the new one glides in while the
                    old one glides out, so the stage is never empty. */}
                <AnimatePresence
                  initial={false}
                  custom={direction}
                  mode="wait"
                  onExitComplete={() => {
                    if (committedSwipe.current) releaseDrag();
                  }}
                >
                  <motion.div
                    className="product-art-v3"
                    key={product.id}
                    custom={direction}
                    variants={reduced ? reducedArtVariants : artVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                  >
                    <motion.span
                      className="product-big-word"
                      initial={reduced ? false : { x: direction > 0 ? 30 : -30 }}
                      animate={{ x: 0 }}
                      transition={{ duration: reduced ? 0 : 0.45 }}
                    >
                      {product.short}
                    </motion.span>
                    <img
                      className="product-image-v3"
                      src={product.image}
                      alt={`${product.name} from ${vendor?.name ?? "a local store"}`}
                      width={720}
                      height={720}
                      fetchPriority="high"
                      decoding="sync"
                      draggable={false}
                    />
                    <div className="product-shadow-v3" />
                    <div className="ingredients-v3" aria-hidden="true">
                      {product.sprites.map((sprite, index) => (
                        <span
                          className={`ingredient-sprite ingredient-${index + 1}`}
                          key={`${product.id}-${sprite}`}
                          style={{ "--depth": 0.35 + index * 0.18 } as ProductStyle}
                        >
                          <motion.span
                            className="ingredient-motion"
                            initial={
                              reduced
                                ? false
                                : {
                                    opacity: 0,
                                    x: direction * (26 + index * 5),
                                    y: index % 2 ? 18 : -18,
                                    scale: 0.55,
                                  }
                            }
                            animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                            exit={
                              reduced
                                ? { opacity: 0, transition: { duration: 0.1 } }
                                : {
                                    opacity: 0,
                                    x: -direction * (20 + index * 4),
                                    scale: 0.6,
                                    // Sprites leave together with the product, never after it.
                                    transition: { duration: 0.15, ease: "easeIn" },
                                  }
                            }
                            transition={
                              reduced
                                ? { duration: 0 }
                                : {
                                    type: "spring",
                                    stiffness: 250,
                                    damping: 17,
                                    delay: index * 0.055,
                                  }
                            }
                          >
                            <img
                              className={`ingredient-float ingredient-float-${index % 2 ? "alt" : "main"}`}
                              src={sprite}
                              alt=""
                              width={120}
                              height={120}
                              style={{ animationDelay: `${index * -0.65}s` }}
                            />
                          </motion.span>
                        </span>
                      ))}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
            <div className="product-dots-v3" aria-label="Choose a product">
              {family.map((item, index) => (
                <button
                  key={item.id}
                  className={item.id === product.id ? "active" : ""}
                  aria-label={`Show ${item.name}`}
                  aria-pressed={item.id === product.id}
                  onClick={() => void choose(item, index > familyIndex ? 1 : -1)}
                />
              ))}
            </div>
            <motion.div
              className="phone-info-sheet"
              key={product.id}
              // Starts partly visible so the details never blink out between products.
              initial={reduced ? false : { y: 24, opacity: 0.45 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: reduced ? 0 : 0.22, ease: [0.2, 0, 0, 1] }}
            >
              <div className="phone-product-heading">
                <div>
                  <h1>{product.name}</h1>
                  <p>
                    <Star size={12} fill="currentColor" />
                    {summary.average.toFixed(1)} <span>({summary.count.toLocaleString()})</span>
                  </p>
                </div>
                <motion.strong
                  key={product.id}
                  initial={reduced ? false : { scale: 0.8 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 320, damping: 18 }}
                >
                  {formatPrice(standardPrice)}
                </motion.strong>
              </div>
              <QuantitySelector
                quantity={quantity}
                setQuantity={(value) => {
                  setQuantity(value);
                  setAdded(false);
                }}
              />
              {actionButtons()}
            </motion.div>
          </div>
          <button className="family-arrow family-arrow-right" aria-label={`Next ${product.family} product`} onClick={() => step(1)}>
            <ArrowRight size={22} />
          </button>
          <FamilySwitcher
            className="family-switcher-phone"
            family={family}
            familyIndex={familyIndex}
            currentId={product.id}
            familyName={product.family}
            onChoose={choose}
          />
        </section>

        <aside className="product-details-v3">
          <div className="tablet-product-heading">
            <span className="panel-kicker">{product.family}</span>
            <h1>{product.name}</h1>
            <p>{product.description}</p>
          </div>
          <NutritionRings product={product} size={STANDARD_PRODUCT_SIZE} id="nutrition-desktop" />
          <ReviewsPanel product={product} localReviews={localReviews} summary={summary} onReview={onReview} id="reviews-desktop" />
          <PairingsPanel products={pairings} />
        </aside>
      </main>

      <main className="product-mobile-details">
        <section className="mobile-description">
          <span className="panel-kicker">WHY YOU’LL LOVE IT</span>
          <h2>Made fresh. Full of character.</h2>
          <p>{product.description}</p>
        </section>
        <NutritionRings product={product} size={STANDARD_PRODUCT_SIZE} id="nutrition-mobile" />
        <StoreCard product={product} vendor={vendor} />
        <ReviewsPanel product={product} localReviews={localReviews} summary={summary} onReview={onReview} id="reviews-mobile" />
        <PairingsPanel products={pairings} />
        <p className="mobile-prepared">
          <ShieldCheck size={14} />
          Prepared when you order. Delivered by Gebeta.
        </p>
      </main>
      {actionButtons(true)}
      <footer className="product-footer-v3">
        <span>Local stores. More choice.</span>
        <span>Swipe or use ← → to explore {product.family}</span>
      </footer>
      <AnimatePresence>
        {flight && (
          <motion.img
            className="fly-product-v3"
            key={flight.key}
            src={flight.image}
            alt=""
            initial={{ x: flight.x, y: flight.y, scale: 1, opacity: 1 }}
            animate={{ x: flight.x + flight.dx, y: flight.y + flight.dy, scale: 0.2, opacity: 0.2 }}
            transition={{ duration: 0.65, ease: "easeInOut" }}
            onAnimationComplete={() => setFlight(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
