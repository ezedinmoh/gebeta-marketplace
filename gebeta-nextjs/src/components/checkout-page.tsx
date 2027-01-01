"use client";
import { ReceiptView } from "./receipt-view";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearch } from "@/lib/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Check,
  ChevronDown,
  Copy,
  CreditCard,
  Home,
  LocateFixed,
  MapPin,
  Phone,
  ShieldCheck,
  ShoppingBag,
  UploadCloud,
  UserRound,
  X,
} from "lucide-react";
import { MarketplaceShell } from "./marketplace";
import { SafeImage } from "./safe-image";
import { LocationModal } from "./location-modal";
import { PaymentSwipe } from "./payment-swipe";
import { DeliveryRouteMap } from "./delivery-route-map";
import { useShopping } from "./shopping-store";
import { useAccount } from "./account-store";
import {
  checkoutRequestId,
  getCheckoutDraft,
  quoteCheckout,
  readReceipt,
  saveCheckoutDraft,
  completeCheckoutAttempt,
  submitCheckout,
  validateCheckout,
  deliverySchema,
  type CheckoutDraft,
} from "@/services/checkout-service";
import { transferProviders } from "@/services/checkout-config";
import { detectCoordinates, reverseLocation } from "@/services/location-service";
import { formatPrice } from "@/lib/catalog";
import { gebetaApi } from "@/lib/gebeta-api";

const checkoutStages = ["Delivery & Payment", "Review"] as const;

export function CheckoutPage() {
  const { cart, setCart, setHasOrder, setOrderedName } = useShopping();
  const account = useAccount();
  const navigate = useNavigate({ from: "/checkout" });
  const { stage = "delivery" } = useSearch({ from: "/checkout" });
  const review = stage === "review";
  const activeIndex = review ? 1 : 0;
  const [fieldFocused, setFieldFocused] = useState(false);
  const [errorTarget, setErrorTarget] = useState<"delivery" | "payment">("delivery");
  const [draft, setDraft] = useState<CheckoutDraft>(getCheckoutDraft);
  const [mapOpen, setMapOpen] = useState(false);
  const [methodsOpen, setMethodsOpen] = useState(false);
  const [error, setError] = useState("");
  const [storageError, setStorageError] = useState("");
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [copied, setCopied] = useState(false);
  const [transition, setTransition] = useState<{ x: number; y: number } | null>(null);
  const lock = useRef(false);
  const request = useRef(checkoutRequestId());
  const provider = transferProviders.find((item) => item.id === draft.provider);
  let pricingError = "";
  let totals: ReturnType<typeof quoteCheckout> | null = null;
  try {
    totals = quoteCheckout(cart, draft.zone, draft.promo);
  } catch (cause) {
    pricingError = cause instanceof Error ? cause.message : "Refresh your cart.";
  }
  const patch = (value: Partial<CheckoutDraft>) => {
    setDraft((current) => ({ ...current, ...value }));
    setError("");
  };
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    setStorageError(saveCheckoutDraft(draft) ? "" : "Your changes cannot be saved right now. Check your browser settings and available space, then try again.");
  }, [draft]);
  useEffect(() => {
    if (account.ready)
      setDraft((current) => ({
        ...current,
        name: current.name || account.name,
        phone: current.phone || account.phone,
      }));
  }, [account.ready, account.name, account.phone]);

  async function detect() {
    setLocating(true);
    setError("");
    try {
      const point = await detectCoordinates();
      let location = { ...point, address: `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}` };
      try {
        location = await reverseLocation(point.lat, point.lng);
      } catch {
        setError("Your location was found, but its address could not be resolved. Add your street or landmark below.");
      }
      patch({
        location,
        ...(location.address.includes(",") && !/^\d/.test(location.address) ? { address: location.address.slice(0, 300) } : {}),
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Location unavailable.");
    } finally {
      setLocating(false);
    }
  }

  async function upload(file?: File) {
    if (!file) return;
    setErrorTarget("payment");
    setUploading(true);
    setProgress(0);
    setError("");
    try {
      patch({ receipt: await readReceipt(file, setProgress) });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Receipt could not be opened. Try another image.");
    } finally {
      setUploading(false);
    }
  }

  function checkPricing() {
    if (pricingError) throw new Error(pricingError);
    if (storageError) throw new Error(storageError);
  }
  function continueReview() {
    const deliveryValid = deliverySchema.safeParse({
      ...draft,
      phone: draft.phone.replace(/[\s()-]/g, ""),
      method: "Chapa",
      provider: null,
      receipt: null,
    }).success;
    const target = deliveryValid ? "payment" : "delivery";
    try {
      validateCheckout(draft);
      checkPricing();
      void navigate({ to: "/checkout", search: { stage: "review" } });
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch (cause) {
      setErrorTarget(target);
      setError(cause instanceof Error ? cause.message : "Check your checkout information.");
      document.getElementById(`checkout-${target}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
  useEffect(() => {
    if (stage === "payment") document.getElementById("checkout-payment")?.scrollIntoView({ block: "start" });
  }, [stage]);

  async function celebrateAndGo(id: string) {
    try {
      window.sessionStorage.setItem(`gebeta.celebrate.${id}`, "1");
    } catch {
      /* Confirmation still works without session storage. */
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) {
      const rect = document.querySelector(".payment-swipe-thumb")?.getBoundingClientRect();
      setTransition({
        x: rect ? rect.left + rect.width / 2 : window.innerWidth / 2,
        y: rect ? rect.top + rect.height / 2 : window.innerHeight * 0.8,
      });
      await new Promise((resolve) => window.setTimeout(resolve, 600));
    }
    await navigate({ to: "/order-placed/$id", params: { id }, replace: true });
  }

  async function place(): Promise<boolean> {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      let orders;
      try {
        orders = await submitCheckout(cart, draft, request.current);
      } catch (firstErr) {
        const msg = firstErr instanceof Error ? firstErr.message : "";
        if (!/checkout details changed|payload_mismatch/i.test(msg)) throw firstErr;
        // Stale idempotency key after cart/address edit — rotate and retry once cleanly.
        completeCheckoutAttempt();
        request.current = checkoutRequestId();
        orders = await submitCheckout(cart, draft, request.current);
      }
      const first = orders[0];
      if (!first) throw new Error("Your cart is empty.");

      setHasOrder(true);
      setOrderedName(cart[0]?.juice.short ?? "your order");
      setCart([]);
      completeCheckoutAttempt();

      // For Chapa orders, initialize hosted checkout through Gebeta's shared backend.
      if (draft.method === "Chapa" && first.checkout_id) {
        try {
          const returnUrl = `${window.location.origin}/checkout/chapa-return`;
          const init = await gebetaApi.payments.initializeChapa({
            checkoutId: first.checkout_id,
            returnUrl,
          });
          if (init.checkoutUrl) {
            window.location.href = init.checkoutUrl;
            return true;
          }
        } catch {
          // Order stays persisted as PENDING; customer can verify or retry on Order Placed.
        }
      }

      await celebrateAndGo(first.id);
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Order could not be saved.");
      lock.current = false;
      setBusy(false);
      return false;
    }
  }

  const orderAction = totals && (
    <div className={`checkout-action-v7 ${fieldFocused ? "checkout-field-focused" : ""}`}>
      {review ? (
        <PaymentSwipe total={totals.total} transfer={draft.method === "Direct Bank Transfer"} disabled={busy || uploading} onComplete={place} />
      ) : (
        <>
          <div className="checkout-action-total">
            <span>Total</span><strong>{formatPrice(totals.total)}</strong></div><button className="journey-primary" disabled={busy || uploading} onClick={continueReview}>
            Continue to Review
            <ArrowRight size={19} />
          </button></>
      )}
    </div>
  );

  const orderSummary = review && totals && (
    <aside className="checkout-summary-v3" aria-label="Order summary and checkout action">
      <section className="journey-card totals-card">
        <span className="panel-kicker">
          {count} ITEM{count === 1 ? "" : "S"} · {totals.groups.length} STORE
          {totals.groups.length === 1 ? "" : "S"}
        </span><h2>Order summary</h2><ul className="summary-items">
          {totals.groups.flatMap((group) =>
            group.items.map((item) => (
              <li key={`${group.vendorId}-${item.juice.id}-${item.size}`}>
                <SafeImage src={item.juice.image} alt="" width={52} height={52} />
                <div>
                  <strong>{item.juice.name}</strong><small>
                    {group.name} · Qty {item.quantity}
                  </small></div><b>{formatPrice(item.quantity * item.unitPrice)}</b></li>
            )),
          )}
        </ul><div>
          <span>Subtotal</span><strong>{formatPrice(totals.subtotal)}</strong></div><div>
          <span>Delivery</span><strong>{formatPrice(totals.delivery)}</strong></div>{totals.discount > 0 && (
          <div className="discount-line">
            <span>Promo · {totals.promotion.code}</span><strong>−{formatPrice(totals.discount)}</strong></div>
        )}
        <div>
          <span>Service fee</span><strong className="free-label">Free</strong></div><div className="final-total">
          <strong>Total</strong><strong>{formatPrice(totals.total)}</strong></div></section>{(error || pricingError || storageError) && (
        <p className="journey-error" role="alert">
          {error || pricingError || storageError}
        </p>
      )}
      {orderAction}
      <p className="journey-assist-note">
        <ShieldCheck size={16} />
        {account.user
          ? `Signed in as ${account.name}. Review your details before confirming.`
          : "Guest checkout is welcome. Review your details before confirming."}
      </p></aside>
  );

  return (
    <MarketplaceShell footer={false} search={false}>
      <div
        className="journey-page checkout-page-v3"
        onFocusCapture={(event) => {
          if (event.target.matches("input,textarea,select")) setFieldFocused(true);
        }}
        onBlurCapture={(event) => {
          if (!(event.relatedTarget instanceof HTMLElement) || !event.relatedTarget.matches("input,textarea,select")) setFieldFocused(false);
        }}
      >
        <main className="journey-container">
          <header className="journey-header">
            {review ? (
              <Link className="journey-icon" to="/checkout" search={{ stage: "delivery" }} aria-label="Back to delivery and payment">
                <ArrowLeft size={23} />
              </Link>
            ) : (
              <Link className="journey-icon" to="/cart" aria-label="Back to cart">
                <ArrowLeft size={23} />
              </Link>
            )}
            <div>
              <span>SECURE CHECKOUT</span><h1>{review ? "Review your order" : "Delivery & Payment"}</h1></div><span className="journey-secure" aria-hidden="true">
              <ShieldCheck size={22} />
            </span></header><ol className="checkout-progress" aria-label="Checkout progress">
            {checkoutStages.map((name, index) => {
              const marker = index < activeIndex ? <Check size={14} /> : index + 1;
              return (
                <li key={name} className={index === activeIndex ? "active" : index < activeIndex ? "complete" : ""}>
                  {index < activeIndex ? (
                    <Link to="/checkout" search={{ stage: "delivery" }} className="checkout-step-link" aria-label={`Return to ${name}`}>
                      <span>{marker}</span><small>{name}</small></Link>
                  ) : (
                    <div className="checkout-step-link" aria-current={index === activeIndex ? "step" : undefined}>
                      <span>{marker}</span><small>{name}</small></div>
                  )}
                </li>
              );
            })}
          </ol>{!cart.length ? (
            <section className="journey-card empty-journey">
              <ShoppingBag size={42} />
              <h2>Your next favourite awaits.</h2><p>Add something delicious to start checkout.</p><Link className="journey-primary" to="/menu">
                Explore the menu <ArrowRight size={18} />
              </Link><Link className="journey-text-button" to="/orders">
                View your orders
              </Link></section>
          ) : (
            <div className="checkout-layout-v3">
              <div className="checkout-form-column">
                {review ? (
                  <>
                    <section className="journey-card">
                      <div className="journey-section-heading">
                        <h2>
                          <ShoppingBag size={20} />
                          Your order
                        </h2><Link to="/cart" className="journey-text-button">
                          Edit cart
                        </Link></div>{totals?.groups.map((group) => (
                        <div className="review-shop" key={group.vendorId}>
                          <h3>{group.name}</h3>{group.items.map((item) => (
                            <div className="journey-product" key={item.juice.id + item.size}>
                              <SafeImage src={item.juice.image} alt={item.juice.name} />
                              <div>
                                <strong>{item.juice.name}</strong><small>
                                  {item.quantity} × {formatPrice(item.unitPrice)}
                                </small></div><b>{formatPrice(item.quantity * item.unitPrice)}</b></div>
                          ))}
                        </div>
                      ))}
                    </section><DeliveryRouteMap groups={totals?.groups ?? []} address={draft.address} />
                    <section className="journey-card">
                      <div className="journey-section-heading">
                        <h2>
                          <MapPin size={20} />
                          Delivery information
                        </h2><Link className="journey-text-button" to="/checkout" search={{ stage: "delivery" }}>
                          Edit
                        </Link></div><strong>{draft.name}</strong><p>{draft.phone}</p><p>{draft.address}</p>{draft.location && (
                        <div className="location-confirmed">
                          <MapPin size={16} />
                          {draft.location.lat.toFixed(5)}, {draft.location.lng.toFixed(5)}
                        </div>
                      )}
                      <small className="journey-muted">{draft.zone} delivery zone</small></section><section className="journey-card">
                      <div className="journey-section-heading">
                        <h2>
                          <CreditCard size={20} />
                          Payment
                        </h2><Link className="journey-text-button" to="/checkout" search={{ stage: "payment" }}>
                          Edit
                        </Link></div><strong>{draft.method === "Chapa" ? "Chapa" : provider?.name}</strong><p>
                        {draft.method === "Chapa"
                          ? "Chapa verification is not connected. This saves your order with payment pending."
                          : "Your receipt will be submitted for seller verification. Payment is not confirmed yet."}
                      </p>{draft.method !== "Chapa" && draft.receipt && <ReceiptView className="review-receipt" receipt={draft.receipt} alt="Payment receipt" />}
                    </section></>
                ) : (
                  <section id="checkout-delivery" className="journey-card">
                    <h2>
                      <MapPin size={20} />
                      Delivery information
                    </h2><label className="journey-field">
                      <UserRound size={19} />
                      <span>
                        Full Name
                        <input
                          autoComplete="name"
                          value={draft.name}
                          maxLength={100}
                          onChange={(event) => patch({ name: event.target.value })}
                          placeholder="Your full name" />
                      </span></label><label className="journey-field">
                      <Phone size={19} />
                      <span>
                        Phone Number
                        <input
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          maxLength={24}
                          value={draft.phone}
                          onChange={(event) => patch({ phone: event.target.value })}
                          placeholder="+251 911 234 567" />
                      </span></label><label className="journey-field journey-address-field">
                      <Home size={19} />
                      <span>
                        Delivery Address
                        <textarea
                          autoComplete="street-address"
                          rows={2}
                          value={draft.address}
                          maxLength={300}
                          onChange={(event) => patch({ address: event.target.value })}
                          placeholder="Street, building or nearby landmark" />
                      </span></label><div className="location-buttons">
                      <button className="journey-primary" disabled={locating} onClick={() => void detect()}>
                        <LocateFixed size={17} />
                        {locating ? "Locating…" : "Detect My Location"}
                      </button><button className="journey-secondary" onClick={() => setMapOpen(true)}>
                        <MapPin size={17} />
                        Select on Map
                      </button></div>{draft.location && (
                      <div className="location-confirmed">
                        <MapPin size={16} />
                        <span>{draft.location.address}</span><button aria-label="Remove selected location" onClick={() => patch({ location: null })}>
                          <X size={15} />
                        </button></div>
                    )}
                    {error && errorTarget === "delivery" && (
                      <p className="journey-error" role="alert">
                        {error}
                      </p>
                    )}
                  </section>
                )}
              </div>{review ? (
                orderSummary
              ) : (
                <aside id="checkout-payment" className="checkout-payment-v7" aria-label="Payment method and checkout action">
                  <div className="checkout-payment-cards">
                    <section className="journey-card">
                      <h2>
                        <CreditCard size={20} />
                        Payment method
                      </h2><button className="payment-selector" aria-expanded={methodsOpen} onClick={() => setMethodsOpen(!methodsOpen)}>
                        <span className={`payment-symbol ${draft.method === "Chapa" ? "chapa-symbol" : "bank-symbol"}`}>
                          {draft.method === "Chapa" ? "C" : <Banknote size={22} />}
                        </span><span>
                          <strong>{draft.method}</strong><small>{draft.method === "Chapa" ? "Easy online payment" : "Bank transfer"}</small></span><ChevronDown size={21} />
                      </button>{methodsOpen && (
                        <div className="payment-options" role="radiogroup" aria-label="Payment method">
                          {["Chapa", "Direct Bank Transfer"].map((method) => (
                            <button
                              key={method}
                              role="radio"
                              aria-checked={draft.method === method}
                              onClick={() => {
                                patch({
                                  method: method === "Chapa" ? "Chapa" : "Direct Bank Transfer",
                                  provider: null,
                                  receipt: null,
                                });
                                setMethodsOpen(false);
                              }}
                            >
                              <span className={`payment-symbol ${method === "Chapa" ? "chapa-symbol" : "bank-symbol"}`}>
                                {method === "Chapa" ? "C" : <Banknote size={20} />}
                              </span><strong>{method}</strong><span className="radio-circle">{draft.method === method && <Check size={12} />}</span></button>
                          ))}
                        </div>
                      )}
                      {draft.method === "Chapa" ? (
                        <p className="payment-description">Pay securely with Chapa (Telebirr, CBE Birr, cards &amp; banks). Payment is verified server-side after checkout.</p>
                      ) : (
                        <div className="provider-section">
                          <p>Choose your transfer provider</p><div role="radiogroup" aria-label="Transfer provider" className="provider-grid">
                            {transferProviders.map((item) => (
                              <button
                                role="radio"
                                aria-checked={draft.provider === item.id}
                                key={item.id}
                                onClick={() => {
                                  patch({ provider: item.id, receipt: null });
                                  setCopied(false);
                                }}
                              >
                                <span className="bank-symbol payment-symbol">
                                  <Banknote size={19} />
                                </span><strong>{item.name}</strong>{draft.provider === item.id && <Check size={16} />}
                              </button>
                            ))}
                          </div></div>
                      )}
                    </section>{draft.method === "Direct Bank Transfer" && provider && (
                      <section className="journey-card transfer-details">
                        <div className="bank-heading">
                          <span className="payment-symbol bank-symbol">
                            <Banknote size={25} />
                          </span><div>
                            <strong>{provider.name}</strong><small>{provider.bank}</small></div><Check size={19} />
                        </div><div className="account-details">
                          <small>Account Number</small><div>
                            <strong>{provider.number}</strong><button
                              className="journey-icon"
                              aria-label="Copy account number"
                              onClick={() => {
                                void navigator.clipboard
                                  .writeText(provider.number)
                                  .then(() => setCopied(true))
                                  .catch(() => {setErrorTarget("payment");setError("Copy is unavailable. Select and copy the account number manually.");});
                              }}
                            >
                              {copied ? <Check size={18} /> : <Copy size={18} />}
                            </button></div><small>Account Holder</small><strong>{provider.holder}</strong><small>Amount to Pay</small><b>{formatPrice(totals?.total ?? 0)}</b></div><p className="transfer-instruction">
                          <ShieldCheck size={19} />
                          <span>Transfer the exact order total to the selected Gebeta Marketplace account and upload your receipt. Your payment will be reviewed by our team before confirmation.</span></p><div className="receipt-area">
                          {draft.receipt ? (
                            <>
                              <ReceiptView receipt={draft.receipt} alt="Uploaded payment receipt" />
                              <button className="receipt-remove" aria-label="Remove receipt" onClick={() => patch({ receipt: null })}>
                                <X size={16} />
                              </button></>
                          ) : (
                            <UploadCloud size={29} />
                          )}
                          <label className="receipt-label">
                            {draft.receipt ? "Replace Payment Receipt" : "Upload Payment Receipt"}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,application/pdf"
                              aria-label="Upload Payment Receipt"
                              disabled={uploading}
                              onChange={(event) => {
                                void upload(event.target.files?.[0]);
                                event.target.value = "";
                              }} />
                          </label><small>JPG, PNG or PDF, up to 5 MB</small>{uploading && <progress aria-label="Receipt processing progress" max={100} value={progress} />}
                        </div></section>
                    )}
                  </div>{((error && errorTarget === "payment") || pricingError || storageError) && (
                    <p className="journey-error" role="alert">
                      {error && errorTarget === "payment" ? error : pricingError || storageError}
                    </p>
                  )}
                  {orderAction}
                  <p className="journey-assist-note">
                    <ShieldCheck size={16} />
                    Review your details before confirming.
                  </p></aside>
              )}
            </div>
          )}
        </main><footer className="journey-footer">Prepared with care. Delivered by Gebeta.</footer>{mapOpen && (
          <LocationModal
            location={draft.location}
            onClose={() => setMapOpen(false)}
            onConfirm={(location) => {
              patch({ location, address: location.address.slice(0, 300) });
              setMapOpen(false);
            }} />
        )}
        <AnimatePresence>
          {transition && (
            <motion.div className="plum-payment-transition" initial={{ clipPath: `circle(0px at ${transition.x}px ${transition.y}px)` }} animate={{ clipPath: `circle(150% at ${transition.x}px ${transition.y}px)` }} transition={{ duration: 0.6, ease: [0.65, 0, 0.35, 1] }} />
          )}
        </AnimatePresence></div></MarketplaceShell>
  );
}
