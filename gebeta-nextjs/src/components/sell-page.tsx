"use client";
import { SafeImage } from "./safe-image";
import { useState, type FormEvent } from "react";
import { Link } from "@/lib/navigation";
import { ArrowRight, Bike, Check, ChevronRight, ClipboardCheck, Store, TrendingUp, Utensils } from "lucide-react";
import { MarketplaceShell, TrustBar } from "./marketplace";
import { submitSellerApplication } from "@/services/marketplace-service";

const initialForm = { business: "", contact: "", phone: "", type: "", location: "" };

export function SellPage() {
  const [submitted, setSubmitted] = useState(false);
  const [values, setValues] = useState(initialForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await submitSellerApplication(values);
      setSubmitted(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The application could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  function update(key: keyof typeof values, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  return (
    <MarketplaceShell>
      <main className="sell-page-main">
        <section className="seller-hero">
          <div>
            <span className="eyebrow">GEBETA FOR BUSINESS</span>
            <h1>You make it.<br /><em>Addis finds it.</em></h1>
            <p>Put your food and drinks in front of more customers. Gebeta brings discovery, ordering and delivery together, so you can focus on what you make best.</p>
            <a href="#seller-application" className="market-primary">Grow with Gebeta <ArrowRight size={19} /></a>
            <small>A simple application. A dedicated partner team.</small>
          </div>
          <div className="seller-hero-art">
            <span className="seller-order-card card-one"><Check size={17} /><span><strong>New order</strong><small>Ready for the kitchen</small></span></span>
            <SafeImage src="/assets/delivery-rider-illustration.webp" alt="Gebeta delivery rider" width={768} height={768} fetchPriority="high" />
            <span className="seller-order-card card-two"><TrendingUp size={17} /><span><strong>More customers</strong><small>One marketplace</small></span></span>
          </div>
        </section>
        <section className="seller-benefits">
          <div><Store size={28} /><h2>Your own storefront</h2><p>Show your menu, tell your story and let customers find your food by category, rating or craving.</p></div>
          <div><ClipboardCheck size={28} /><h2>Orders, organized</h2><p>Receive marketplace orders through one clear flow, from customer choice to kitchen acceptance.</p></div>
          <div><Bike size={28} /><h2>Delivery, handled</h2><p>The Gebeta delivery team collects accepted orders and takes them to the customer.</p></div>
        </section>
        <section className="seller-how">
          <div><span className="eyebrow">A SIMPLE PARTNERSHIP</span><h2>From your kitchen<br />to more tables<em>.</em></h2></div>
          <ol>
            <li><span>01</span><div><strong>Tell us about your business</strong><p>Share your store, menu and delivery area.</p></div></li>
            <li><span>02</span><div><strong>Build your Gebeta menu</strong><p>Add your products, prices and availability.</p></div></li>
            <li><span>03</span><div><strong>Accept orders. We deliver.</strong><p>Prepare each order and hand it to our rider.</p></div></li>
          </ol>
        </section>
        <section className="seller-application" id="seller-application">
          <div>
            <span className="eyebrow">START THE CONVERSATION</span>
            <h2>Bring your business<br />to Gebeta<em>.</em></h2>
            <p>Tell us about your business and save your partnership application.</p>
            <div className="seller-note"><Utensils size={20} /><span>Restaurants, cafés, juice bars, bakeries, grocery stores and home kitchens are all welcome.</span></div>
            <Link className="account-link" to="/seller">Open the seller dashboard instead →</Link>
          </div>
          {submitted ? (
            <div className="seller-success" role="status">
              <span><Check size={30} /></span>
              <h3>Looks good, {values.business}.</h3>
              <p>Your partnership application is ready. You can return to review it whenever you’re ready.</p>
              <button onClick={() => { setSubmitted(false); setValues(initialForm); }}>Save another application <ArrowRight size={16} /></button>
              <Link to="/shops">Explore local stores <ChevronRight size={16} /></Link>
            </div>
          ) : (
            <form onSubmit={(event) => void submit(event)}>
              <label>Business name<input required minLength={2} maxLength={120} placeholder="e.g. Habesha Kitchen" value={values.business} onChange={(event) => update("business", event.target.value)} /></label>
              <label>Contact name<input required minLength={2} maxLength={100} autoComplete="name" placeholder="Your full name" value={values.contact} onChange={(event) => update("contact", event.target.value)} /></label>
              <label>Phone number<input required type="tel" autoComplete="tel" placeholder="+251 911 234 567" value={values.phone} onChange={(event) => update("phone", event.target.value)} /></label>
              <label>Business type<select required value={values.type} onChange={(event) => update("type", event.target.value)}>
                <option value="" disabled>Choose one</option><option>Restaurant or kitchen</option><option>Café or juice bar</option><option>Bakery or desserts</option><option>Grocery store</option><option>Other food business</option>
              </select></label>
              <label>Location<input required minLength={2} maxLength={180} placeholder="Neighbourhood, Addis Ababa" value={values.location} onChange={(event) => update("location", event.target.value)} /></label>
              {error && <p className="form-message" role="alert">{error}</p>}
              <button className="market-primary" type="submit" disabled={busy}>{busy ? "Saving…" : "Save application"}<ArrowRight size={18} /></button>
              <small>Your details are used only for your partnership application.</small>
            </form>
          )}
        </section>
        <TrustBar />
      </main>
    </MarketplaceShell>
  );
}
