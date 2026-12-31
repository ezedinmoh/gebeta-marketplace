"use client";
import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { Link } from "@/lib/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, ChevronDown, Clock3, MapPin, Plus, Star} from "lucide-react";
import type { Product, Vendor } from "@/lib/catalog";
import { formatPrice } from "@/lib/catalog";
import type { Size } from "@/lib/juices";
import { addItem, unitPrice } from "@/lib/juices";
import { addProductReview, listProductReviews, reviewSummary, submitProductReview, type ProductReview } from "@/services/review-service";
import { useAccount } from "./account-store";
import { useShopping } from "./shopping-store";
import { SafeImage } from "./safe-image";

export function NutritionRings({ product, size, id }: { product: Product; size: Size; id?: string }) {
  const reduced = useReducedMotion();
  const factor = size === "S" ? 0.85 : size === "L" ? 1.2 : 1;
  const values = [
    { label: "Calories", unit: "kcal", value: Math.round(product.nutrition.calories * factor), max: 1000 },
    { label: "Protein", unit: "g", value: Math.round(product.nutrition.protein * factor), max: 60 },
    { label: "Carbs", unit: "g", value: Math.round(product.nutrition.carbs * factor), max: 120 },
    { label: "Fibre", unit: "g", value: Math.round(product.nutrition.fibre * factor), max: 30 },
  ];
  return (
    <section className="nutrition-panel" id={id} aria-labelledby={id ? `${id}-title` : undefined}>
      <div className="panel-kicker">GOOD TO KNOW</div>
      <h2 id={id ? `${id}-title` : undefined}>Nutrition at a glance</h2>
      <div className="nutrition-ring-grid">
        {values.map((item) => {
          const percentage = Math.min(94, Math.max(8, Math.round((item.value / item.max) * 100)));
          return (
            <div className="nutrition-ring-item" key={item.label}>
              <div className="nutrition-ring-visual">
                <svg viewBox="0 0 48 48" aria-hidden="true">
                  <circle className="nutrition-track" cx="24" cy="24" r="20" pathLength="100" />
                  <motion.circle
                    key={`${item.label}-${item.value}`}
                    className="nutrition-value"
                    cx="24" cy="24" r="20" pathLength="100"
                    initial={reduced ? false : { strokeDashoffset: 100 }}
                    animate={{ strokeDashoffset: 100 - percentage }}
                    transition={{ duration: reduced ? 0 : 0.6, ease: "easeOut" }}
                  />
                </svg>
                <strong>{item.value}<small>{item.unit}</small></strong>
              </div>
              <span>{item.label}</span>
            </div>
          );
        })}
      </div>
      <p>Estimated values for a standard serving. Recipes may vary slightly.</p>
    </section>
  );
}

export function StoreCard({ product, vendor }: { product: Product; vendor: Vendor | undefined }) {
  if (!vendor) return null;
  return (
    <section className="product-store-card" aria-label={`Available at ${vendor.name}`}>
      <SafeImage src={vendor.cover} alt="" width={112} height={112} loading="lazy" />
      <div className="product-store-copy">
        <span>AVAILABLE AT</span>
        <Link to="/shop/$id" params={{ id: vendor.id }}>{vendor.name}<ArrowRight size={15} /></Link>
        <div><Star size={12} fill="currentColor" />{vendor.rating}<Clock3 size={12} />{product.deliveryTime} min</div>
        <small><MapPin size={11} />{vendor.location} · {formatPrice(vendor.deliveryFee ?? 40)} delivery</small>
      </div>
    </section>
  );
}

type Summary = ReturnType<typeof reviewSummary>;
export function ReviewsPanel({ product, localReviews, summary, onReview, id }: { product: Product; localReviews: ProductReview[]; summary: Summary; onReview: (review: ProductReview) => void; id: string }) {
  const { name } = useAccount();
  const [showAll, setShowAll] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const reviews = useMemo(() => listProductReviews(product, localReviews), [product, localReviews]);
  const visible = showAll ? reviews : reviews.slice(0, 3);
  useEffect(() => { setShowAll(false); setFormOpen(false); setRating(0); setText(""); setError(""); setSaved(false); }, [product.id]);
  function submit(event: FormEvent) {
    event.preventDefault(); setError(""); setSaved(false);
    try {
      const review = addProductReview(product.id, rating, text, name || "Guest food lover");
      void submitProductReview(product.id, review.rating, review.text).catch(() => undefined);
      onReview(review); setText(""); setRating(0); setSaved(true); setFormOpen(false);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Your review could not be saved."); }
  }
  return (
    <section className="reviews-panel" id={id} aria-labelledby={`${id}-title`}>
      <div className="reviews-heading">
        <div><span className="panel-kicker">FROM THE NEIGHBOURHOOD</span><h2 id={`${id}-title`}>Reviews</h2></div>
        <div className="review-average"><strong>{summary.average.toFixed(1)}</strong><span><Star size={13} fill="currentColor" />{summary.count.toLocaleString()} reviews</span></div>
      </div>
      <div className="review-breakdown" aria-label="Star rating breakdown">
        {summary.breakdown.map((row) => <div key={row.stars}><span>{row.stars}</span><Star size={10} fill="currentColor" /><i><b style={{ width: `${summary.count ? Math.round((row.count / summary.count) * 100) : 0}%` }} /></i></div>)}
      </div>
      <div className="review-list">
        <AnimatePresence initial={false}>
          {visible.map((review) => <motion.article key={review.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            <div><strong>{review.author}</strong><span>{Array.from({ length: 5 }, (_, index) => <Star key={index} size={11} fill={index < review.rating ? "currentColor" : "none"} />)}</span></div>
            <p>{review.text}</p><small>{review.sample ? "Customer review" : "Your review"}</small>
          </motion.article>)}
        </AnimatePresence>
      </div>
      {reviews.length > 3 && <button className="reviews-see-all" onClick={() => setShowAll((value) => !value)}>{showAll ? "Show less" : `See all ${reviews.length} written reviews`}<ChevronDown size={14} /></button>}
      <button className="write-review-button" onClick={() => { setFormOpen((value) => !value); setSaved(false); }} aria-expanded={formOpen}>{formOpen ? "Close review form" : "Write a review"}<ArrowRight size={15} /></button>
      {saved && <p className="review-saved" role="status"><Check size={14} />Your review is saved and included in the rating.</p>}
      <AnimatePresence>
        {formOpen && <motion.form className="review-form" onSubmit={submit} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
          <fieldset><legend>Your rating</legend><div className="review-star-input">{[1, 2, 3, 4, 5].map((value) => <button type="button" key={value} aria-label={`${value} star${value > 1 ? "s" : ""}`} aria-pressed={rating === value} onClick={() => setRating(value)}><Star size={24} fill={value <= rating ? "currentColor" : "none"} /></button>)}</div></fieldset>
          <label>Your review<textarea value={text} onChange={(event) => setText(event.target.value)} maxLength={500} rows={3} placeholder="What did you enjoy?" /></label>
          <small>{text.length}/500 characters</small>
          {error && <p role="alert" className="review-error">{error}</p>}
          <button type="submit" className="review-submit">Publish review<ArrowRight size={15} /></button>
        </motion.form>}
      </AnimatePresence>
    </section>
  );
}

export function PairingsPanel({ products, title = "Goes well with" }: { products: Product[]; title?: string }) {
  const { cart, setCart } = useShopping();
  const [added, setAdded] = useState<string | null>(null);
  const instance = useId();
  if (!products.length) return null;
  return (
    <section className="pairings-panel" aria-label={title}>
      <span className="panel-kicker">MAKE IT A MEAL</span><h2>{title}</h2>
      <div className="pairing-list">
        {products.map((product) => <motion.article layout key={`${instance}-${product.id}`}>
          <Link to="/product/$id" params={{ id: product.id }} replace><SafeImage src={product.image} alt={product.name} width={84} height={84} loading="lazy" /><span><strong>{product.name}</strong><small>{formatPrice(unitPrice(product, "M"))}</small></span></Link>
          <button aria-label={`Add ${product.name}`} className={added === product.id ? "added" : ""} onClick={() => { setCart(addItem(cart, { juice: product, size: "M", quantity: 1, unitPrice: unitPrice(product, "M") })); setAdded(product.id); window.setTimeout(() => setAdded(null), 1400); }}>{added === product.id ? <Check size={16} /> : <Plus size={16} />}</button>
        </motion.article>)}
      </div>
    </section>
  );
}
