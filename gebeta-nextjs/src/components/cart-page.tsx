"use client";
import { useEffect, useMemo, useState } from "react";
import { Link } from "@/lib/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, Minus, Plus, ShieldCheck, ShoppingBag, Store, TicketPercent, Trash2, Undo2 } from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import { addItem, changeQuantity, unitPrice, volumes, type CartItem } from "@/lib/juices";
import { recommendationsFor } from "@/lib/commerce";
import { promoDetails } from "@/lib/delivery";
import { getCheckoutDraft, quoteCheckout, saveCheckoutDraft } from "@/services/checkout-service";
import { MarketplaceShell } from "./marketplace";
import { useCatalog } from "./catalog-store";
import { useShopping } from "./shopping-store";
import { SafeImage } from "./safe-image";

const keyOf = (item: CartItem) => `${item.juice.id}-${item.size}`;

export function CartPage() {
  const { products } = useCatalog();
  const { cart, setCart } = useShopping();
  const [draft, setDraft] = useState(getCheckoutDraft);
  const [promoInput, setPromoInput] = useState(draft.promo ?? "");
  const [promoMessage, setPromoMessage] = useState("");
  const [removed, setRemoved] = useState<{ item: CartItem; index: number } | null>(null);
  const [clearedItems, setClearedItems] = useState<CartItem[] | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  let pricingError = "";
  let totals: ReturnType<typeof quoteCheckout> | null = null;
  try { totals = quoteCheckout(cart, draft.zone, draft.promo); } catch (cause) { pricingError = cause instanceof Error ? cause.message : "Your cart needs to be refreshed."; }
  const effectiveCart = useMemo(() => totals?.groups.flatMap((group) => group.items) ?? cart, [totals, cart]);
  const recommendations = recommendationsFor(effectiveCart, products, 3);
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    if (!removed && !clearedItems) return;
    const timer = window.setTimeout(() => { setRemoved(null); setClearedItems(null); }, 5500);
    return () => window.clearTimeout(timer);
  }, [removed, clearedItems]);

  function update(item: CartItem, delta: number) { setCart((current) => current.map((choice) => keyOf(choice) === keyOf(item) ? { ...choice, quantity: changeQuantity(choice.quantity, delta) } : choice)); }
  function remove(item: CartItem) {
    const index = cart.findIndex((choice) => keyOf(choice) === keyOf(item));
    setClearedItems(null);
    setRemoved({ item, index }); setCart((current) => current.filter((choice) => keyOf(choice) !== keyOf(item)));
  }
  function removeAll() {
    if (!cart.length) return;
    setRemoved(null);
    setClearedItems([...cart]);
    setCart([]);
  }
  function undo() {
    if (clearedItems) {
      setCart(clearedItems);
      setClearedItems(null);
      return;
    }
    if (!removed) return;
    setCart((current) => { const next = [...current]; next.splice(Math.min(removed.index, next.length), 0, removed.item); return next; });
    setRemoved(null);
  }
  function applyPromo() {
    const result = promoDetails(effectiveCart, promoInput);
    setPromoMessage(result.message);
    if (result.valid) {
      const next = { ...draft, promo: result.code };
      if (saveCheckoutDraft(next)) setDraft(next);
      else setPromoMessage("The promo code could not be saved. Please try again.");
    }
  }
  function quickAdd(productId: string) {
    const product = products.find((item) => item.id === productId);
    if (!product) return;
    setCart((current) => addItem(current, { juice: product, size: "M", quantity: 1, unitPrice: unitPrice(product, "M") }));
    setAdded(productId); window.setTimeout(() => setAdded(null), 1400);
  }

  const summary = totals && <aside className="cart-summary-v3">
    <span className="panel-kicker">YOUR ORDER</span><h2>Cart summary</h2>
    <div className="cart-promo"><label htmlFor="cart-promo-code">Promo code</label><div><TicketPercent size={16} /><input id="cart-promo-code" value={promoInput} onChange={(event) => setPromoInput(event.target.value.toUpperCase())} placeholder="e.g. FRESH30" maxLength={30} /><button onClick={applyPromo}>Apply</button></div>{promoMessage && <p className={totals.promotion.valid ? "promo-success" : "promo-error"} role="status">{promoMessage}</p>}{totals.promotion.valid && <small>{totals.promotion.code} is active</small>}</div>
    <div className="cart-total-lines"><div><span>Subtotal</span><strong>{formatPrice(totals.subtotal)}</strong></div><div><span>Delivery · {totals.groups.length} store{totals.groups.length === 1 ? "" : "s"}</span><strong>{formatPrice(totals.delivery)}</strong></div>{totals.discount > 0 && <div className="discount-line"><span>Promo discount</span><strong>−{formatPrice(totals.discount)}</strong></div>}<div><span>Service fee</span><strong className="free-label">Free</strong></div><div className="cart-grand-total"><span>Total</span><strong>{formatPrice(totals.total)}</strong></div></div>
    <Link to="/checkout" className="cart-checkout-button market-primary">Proceed to checkout<ArrowRight size={18} /></Link>
    <p><ShieldCheck size={13} />Guest checkout · no account needed</p>
  </aside>;

  return (
    <MarketplaceShell>
      <main className="cart-page-v3">
        <div className="cart-page-heading"><div><span className="panel-kicker">GOOD CHOICES, ALL TOGETHER</span><h1>Your cart<span>.</span></h1><p>{count ? `${count} item${count === 1 ? "" : "s"} from ${totals?.groups.length ?? 0} local store${totals?.groups.length === 1 ? "" : "s"}.` : "Your next favourite is waiting."}</p></div><div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>{cart.length > 0 && <button type="button" onClick={removeAll} aria-label="Remove all items from cart" style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "transparent", border: "1px solid currentColor", borderRadius: 999, padding: "7px 14px", fontSize: 13, fontWeight: 600, color: "#b42318", cursor: "pointer" }}><Trash2 size={15} />Remove all</button>}<Link to="/menu">Keep exploring<ArrowRight size={16} /></Link></div></div>
        {pricingError && <p className="journey-error" role="alert">{pricingError}</p>}
        {!cart.length ? <section className="empty-cart-v3"><span><ShoppingBag size={38} /></span><h2>A little room for something delicious.</h2><p>Explore independent Addis stores and add your favourites. We’ll group everything by store here.</p><Link className="market-primary" to="/menu">Explore the menu<ArrowRight size={18} /></Link></section> : <div className="cart-layout-v3"><div className="cart-main-column">
          <div className="cart-store-groups">{pricingError&&cart.map(item=><article className="cart-line-item" key={keyOf(item)}><SafeImage src={item.juice.image} alt={item.juice.name} width={72} height={72}/><div><strong>{item.juice.name}</strong><p>Check availability before continuing.</p><button aria-label={`Remove ${item.juice.name}`} onClick={()=>remove(item)}>Remove item</button></div></article>)}{totals?.groups.map((group) => <section className="cart-store-group" key={group.vendorId}><header><span><Store size={18} /></span><div><h2>{group.name}</h2><p>Delivery {formatPrice(group.fee)} · about {group.minutes}–{group.minutes + 10} min</p></div></header><div>{group.items.map((item) => <motion.article layout className="cart-line-item" key={keyOf(item)}>
            <Link to="/product/$id" params={{ id: item.juice.id }} className="cart-line-image"><SafeImage src={item.juice.image} alt={item.juice.name} width={120} height={120} /></Link>
            <div className="cart-line-copy"><Link to="/product/$id" params={{ id: item.juice.id }}>{item.juice.name}</Link><small>{item.juice.sized ? `${item.size} · ${item.juice.family === "Pizza" ? "selected size" : `${volumes[item.size]} ml`}` : item.juice.family}</small><span>{formatPrice(item.unitPrice)} each</span><div className="cart-line-quantity"><button aria-label={`Decrease ${item.juice.name} quantity`} disabled={item.quantity === 1} onClick={() => update(item, -1)}><Minus size={14} /></button><strong>{item.quantity}</strong><button aria-label={`Increase ${item.juice.name} quantity`} disabled={item.quantity === 20} onClick={() => update(item, 1)}><Plus size={14} /></button></div></div>
            <div className="cart-line-end"><strong>{formatPrice(item.unitPrice * item.quantity)}</strong><button aria-label={`Remove ${item.juice.name}`} onClick={() => remove(item)}><Trash2 size={16} /><span>Remove</span></button></div>
          </motion.article>)}</div></section>)}</div>
          <section className="cart-recommendations"><div><span className="panel-kicker">A LITTLE EXTRA GOOD</span><h2>Goes well with your order</h2><p>Suggestions refresh with your cart and never repeat what’s already in it.</p></div><div className="cart-recommendation-grid">{recommendations.map((product) => <motion.article layout key={product.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}><Link to="/product/$id" params={{ id: product.id }}><SafeImage src={product.image} alt={product.name} width={160} height={160} loading="lazy" /><strong>{product.name}</strong><small>{formatPrice(unitPrice(product, "M"))}</small></Link><button className={added === product.id ? "added" : ""} onClick={() => quickAdd(product.id)}>{added === product.id ? <><Check size={15} />Added</> : <><Plus size={15} />Quick add</>}</button></motion.article>)}</div></section>
        </div>{summary}</div>}
        {!cart.length && <section className="cart-recommendations empty-recommendations"><div><span className="panel-kicker">POPULAR RIGHT NOW</span><h2>A good place to start</h2></div><div className="cart-recommendation-grid">{recommendations.map((product) => <article key={product.id}><Link to="/product/$id" params={{ id: product.id }}><SafeImage src={product.image} alt={product.name} width={160} height={160} /><strong>{product.name}</strong><small>{formatPrice(unitPrice(product, "M"))}</small></Link><button onClick={() => quickAdd(product.id)}><Plus size={15} />Quick add</button></article>)}</div></section>}
      </main>
      {cart.length > 0 && totals && <div className="cart-mobile-total"><div><small>Total · {count} items</small><strong>{formatPrice(totals.total)}</strong></div><Link className="market-primary" to="/checkout">Checkout<ArrowRight size={17} /></Link></div>}
      <AnimatePresence>{(removed || clearedItems) && <motion.div className="undo-cart-toast" role="status" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }}><span>{clearedItems ? `Cleared ${clearedItems.reduce((sum, item) => sum + item.quantity, 0)} item${clearedItems.reduce((sum, item) => sum + item.quantity, 0) === 1 ? "" : "s"} from cart` : `${removed!.item.juice.name} removed`}</span><button onClick={undo}><Undo2 size={15} />Undo</button></motion.div>}</AnimatePresence>
    </MarketplaceShell>
  );
}
