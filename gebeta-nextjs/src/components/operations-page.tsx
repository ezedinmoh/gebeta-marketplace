"use client";
import { GebetaLogo } from "./gebeta-logo";
import { SafeImage } from "./safe-image";
import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "@/lib/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { categories, type Category } from "@/lib/catalog";
import { MarketplaceShell } from "./marketplace";
import { useAccount } from "./account-store";
import { useCatalog } from "./catalog-store";
import {
  addRider,
  assignRider,
  listCustomerOrders,
  listDeliveryOrders,
  listRiders,
  listSellerOrders,
  progressOrder,
} from "@/services/order-service";
import {
  deleteProduct,
  getSellerProducts,
  getSellerShop,
  openShop,
  saveProduct,
  toggleProduct,
  updateShopDelivery,
} from "@/services/marketplace-service";
import type { Order } from "@/services/types";
// verifyTransfer removed: payment authority belongs to Gebeta staff only (rule 6).

function SignInGate({ title }: { title: string }) {
  return (
    <MarketplaceShell>
      <main className="workspace-main">
        <div className="workspace-heading"><h1>{title}<em>.</em></h1></div>
        <section className="workspace-card">
          <p>Sign in to your account to access this part of Gebeta.</p>
          <Link className="market-primary" to="/login">Log in to continue →</Link>
        </section>
      </main>
    </MarketplaceShell>
  );
}

function OrderCard({ order, action }: { order: Order; action?: ReactNode }) {
  const { vendors } = useCatalog();
  // Payment status is read-only for sellers; Gebeta staff manage approvals (rule 6).
  const paymentLabel =
    order.checkout?.paymentStatus === "PAID" ? "Payment verified" :
    order.checkout?.paymentStatus === "PENDING_VERIFICATION" ? "Receipt submitted · awaiting Gebeta verification" :
    order.checkout?.paymentStatus === "REJECTED" ? "Receipt rejected — customer needs to resubmit" :
    order.checkout?.paymentStatus ? order.checkout.paymentStatus.replaceAll("_", " ") :
    null;
  return (
    <article className="workspace-card order-card">
      <div className="order-heading">
        <h2>{vendors.find((vendor) => vendor.id === order.shop_id)?.name ?? "Store order"}</h2>
        <span className={`status-pill status-${order.status}`}>{order.status.replace("_", " ")}</span>
      </div>
      <small className="workspace-muted">#{order.id.slice(-8)} · {new Date(order.created_at).toLocaleDateString()}</small>
      {order.items.map((line, index) => (
        <div className="summary-row" key={`${line.productId}-${line.size}-${index}`}>
          <span>{line.quantity} × {line.name}{line.size !== "M" ? ` · ${line.size}` : ""}</span>
          <strong>{line.quantity * line.unitPrice} ETB</strong>
        </div>
      ))}
      {(order.status === "picked_up" || order.status === "delivered") && (
        <div className="order-ride"><GebetaLogo symbolOnly ride={order.status === "delivered" ? "delivered" : "loop"} /><strong>{order.status === "delivered" ? "Delivered" : "On the way"}</strong></div>
      )}
      <div className="order-address"><strong>{order.zone}</strong><span>{order.address}</span></div>
      <div className="summary-row"><span>Delivery · {order.delivery_minutes}–{order.delivery_minutes + 10} min estimate</span><strong>{order.delivery_fee} ETB</strong></div>
      <div className="summary-row summary-total"><span>Total · {order.payment_method}</span><strong>{order.subtotal + order.delivery_fee} ETB</strong></div>
      <small className="workspace-muted">{order.rider_id ? "Rider assigned" : "Awaiting rider assignment"}</small>
      {action}
      {paymentLabel && <p className="workspace-muted">Payment: {paymentLabel}</p>}
    </article>
  );
}

export function CustomerOrders() {
  const { user, ready } = useAccount();
  const query = useQuery({
    queryKey: ["private", "orders", user?.id],
    enabled: Boolean(user),
    queryFn: () => listCustomerOrders(user!.id),
  });
  if (ready && !user) return <SignInGate title="Your orders" />;
  const orders = query.data ?? [];
  return (
    <MarketplaceShell>
      <main className="workspace-main">
        <div className="workspace-heading">
          <span className="eyebrow">FROM KITCHEN TO DOOR</span>
          <h1>Your orders<em>.</em></h1>
          <p>Each shop accepts and prepares its order. Refresh to see the latest delivery updates.</p>
          <button className="workspace-secondary" onClick={() => void query.refetch()}>Refresh orders</button>
        </div>
        <div className="dashboard-stats" aria-label="Order statistics">
          <span><strong>{orders.length}</strong><small>Total orders</small></span>
          <span><strong>{orders.filter((order) => !["delivered", "cancelled"].includes(order.status)).length}</strong><small>In progress</small></span>
          <span><strong>{orders.filter((order) => order.status === "delivered").length}</strong><small>Delivered</small></span>
        </div>
        {!ready || query.isPending ? (
          <div className="order-loading" role="status"><GebetaLogo symbolOnly ride="loop" /><p>Loading orders…</p><span className="loading-skeleton" /></div>
        ) : query.error ? (
          <p role="alert">{query.error instanceof Error ? query.error.message : "Orders could not load. Please refresh."}</p>
        ) : orders.length ? (
          <div className="orders-grid">{orders.map((order) => <OrderCard order={order} key={order.id} />)}</div>
        ) : (
          <section className="workspace-card"><h2>Your next favourite awaits.</h2><p>No orders yet. Discover something good.</p><Link className="market-primary" to="/menu">Explore the menu →</Link></section>
        )}
      </main>
    </MarketplaceShell>
  );
}

export function SellerDashboard() {
  const { user, ready, refresh } = useAccount();
  const qc = useQueryClient();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [shopName, setShopName] = useState("");
  const [location, setLocation] = useState("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [image, setImage] = useState("");
  const [category, setCategory] = useState<Category>("Burgers");
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const shopQuery = useQuery({
    queryKey: ["private", "shop", user?.id],
    enabled: Boolean(user),
    queryFn: () => getSellerShop(user!.id),
  });
  const shop = shopQuery.data;
  const productQuery = useQuery({
    queryKey: ["private", "products", shop?.id],
    enabled: Boolean(shop),
    queryFn: () => getSellerProducts(shop!.id),
  });
  const orders = useQuery({
    queryKey: ["private", "seller-orders", shop?.id],
    enabled: Boolean(shop),
    queryFn: () => listSellerOrders(user!.id),
  });

  async function run(action: () => Promise<unknown>, success: string): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    setMessage("");
    try {
      await action();
      setMessage(success);
      await qc.invalidateQueries({ queryKey: ["private"] });
      await qc.invalidateQueries({ queryKey: ["marketplace"] });
      await refresh();
      return true;
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function add(event: FormEvent) {
    event.preventDefault();
    if (!shop) return;
    void run(
      () => saveProduct(user!.id, shop.id, { name: name.trim(), price: Number(price), image: image.trim(), category }, editing ?? undefined),
      editing ? "Product updated." : "Product added to your storefront.",
    ).then((saved) => {
      if (!saved) return;
      setEditing(null);
      setName("");
      setPrice("");
      setImage("");
    });
  }

  if (ready && !user) return <SignInGate title="Seller dashboard" />;
  const products = productQuery.data ?? [];
  const orderRows = orders.data ?? [];
  return (
    <MarketplaceShell>
      <main className="workspace-main">
        <div className="workspace-heading">
          <span className="eyebrow">GEBETA FOR BUSINESS</span>
          <h1>{shop?.name ?? "Your seller dashboard"}<em>.</em></h1>
          <p>Manage your own menu, delivery estimates, and incoming orders.</p>
        </div>
        {message && <p className="form-message" role="status">{message}</p>}
        {!ready || shopQuery.isPending ? <p role="status">Loading your shop…</p> : shopQuery.error ? (
          <p role="alert">{shopQuery.error instanceof Error ? shopQuery.error.message : "Your shop could not load."}</p>
        ) : !shop ? (
          <form className="workspace-card onboarding-card" onSubmit={(event) => {
            event.preventDefault();
            void run(() => openShop(user!.id, shopName, location), "Your shop is open. Add your first product.");
          }}>
            <h2>Open your own storefront</h2>
            <p>Create a new storefront for your account and start building your menu.</p>
            <label className="workspace-field">Shop name<input required minLength={2} maxLength={120} value={shopName} onChange={(event) => setShopName(event.target.value)} /></label>
            <label className="workspace-field">Shop location<input required minLength={2} maxLength={180} value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Neighbourhood, Addis Ababa" /></label>
            <button className="market-primary" disabled={busy}>Create my shop</button>
          </form>
        ) : (
          <>
            <div className="dashboard-stats" aria-label="Seller statistics">
              <span><strong>{products.length}</strong><small>Products</small></span>
              <span><strong>{products.filter((product) => product.available !== false).length}</strong><small>Available</small></span>
              <span><strong>{orderRows.filter((order) => !["delivered", "cancelled"].includes(order.status)).length}</strong><small>Active orders</small></span>
              <span><strong>{orderRows.filter((order) => order.status === "delivered").reduce((sum, order) => sum + order.subtotal, 0)} ETB</strong><small>Total sales</small></span>
            </div>
            <div className="dashboard-grid">
              <form className="workspace-card" onSubmit={add}>
                <h2>{editing ? "Edit product" : "Add a product"}</h2>
                <label className="workspace-field">Product name<input required minLength={2} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} /></label>
                <label className="workspace-field">Price (ETB)<input type="number" required min={1} max={100000} step={1} value={price} onChange={(event) => setPrice(event.target.value)} /></label>
                <label className="workspace-field">Category<select value={category} onChange={(event) => setCategory(categories.find((item) => item.name === event.target.value)?.name ?? "Juices")}>{categories.map((item) => <option key={item.name}>{item.name}</option>)}</select></label>
                <label className="workspace-field">Product photo URL<input required value={image} onChange={(event) => setImage(event.target.value)} placeholder="https://… or /assets/food-fries.webp" /></label>
                <p className="workspace-muted">Add an HTTPS photo URL for your product.</p>
                <button className="market-primary" disabled={busy}>{editing ? "Save product" : "Add product"}</button>
                {editing && <button type="button" className="text-button" onClick={() => { setEditing(null); setName(""); setPrice(""); setImage(""); }}>Cancel edit</button>}
              </form>
              <section className="workspace-card">
                <h2>Your products</h2>
                {productQuery.error ? <p role="alert">Products could not load.</p> : !products.length ? <p>Add your first product to appear on Gebeta.</p> : products.map((product) => (
                  <div className="seller-product" key={product.id}>
                    <SafeImage src={product.image} alt={product.name} />
                    <div><strong>{product.name}</strong><small>{product.price} ETB · {product.available !== false ? "Available" : "Hidden"}</small></div>
                    <button className="workspace-secondary" disabled={busy} onClick={() => { setEditing(product.id); setName(product.name); setPrice(String(product.price)); setImage(product.image); setCategory(product.category); }}>Edit</button>
                    <button className="workspace-secondary" disabled={busy} onClick={() => void run(() => toggleProduct(user!.id, shop.id, product.id), "Availability updated.")}>{product.available !== false ? "Hide" : "Show"}</button>
                    <button className="workspace-secondary danger-button" disabled={busy} onClick={() => {
                      if (confirmDelete === product.id) {
                        void run(() => deleteProduct(user!.id, shop.id, product.id), "Product deleted.");
                        setConfirmDelete(null);
                      } else setConfirmDelete(product.id);
                    }}>{confirmDelete === product.id ? "Confirm delete" : "Delete"}</button>
                  </div>
                ))}
                <Link className="account-link" to="/shop/$id" params={{ id: shop.id }}>View my storefront →</Link>
              </section>
            </div>
            <form key={shop.id + String(shop.deliveryFee) + shop.deliveryTime} className="workspace-card delivery-settings" onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              void run(() => updateShopDelivery(user!.id, shop.id, Number(data.get("fee")), Number(data.get("minutes"))), "Delivery estimates saved.");
            }}>
              <h2>Shop delivery estimates</h2>
              <label className="workspace-field">Base delivery fee (ETB)<input name="fee" required type="number" min={0} max={500} defaultValue={shop.deliveryFee ?? 40} /></label>
              <label className="workspace-field">Preparation + delivery (minutes)<input name="minutes" required type="number" min={5} max={120} defaultValue={Number.parseInt(shop.deliveryTime)} /></label>
              <button className="market-primary" disabled={busy}>Save estimates</button>
            </form>
            <div className="workspace-heading"><h2>Incoming orders</h2><button className="workspace-secondary" onClick={() => void orders.refetch()}>Refresh orders</button></div>
            {orders.error ? <p role="alert">Orders could not load.</p> : orderRows.length ? (
              <div className="orders-grid">{orderRows.map((order) => (
                <OrderCard key={order.id} order={order} action={<div className="order-actions">
                  {order.status === "placed" && <>
                    <button className="market-primary" disabled={busy} onClick={() => void run(() => progressOrder(user!.id, order.id, "accepted"), "Order accepted.")}>Accept order</button>
                    <button className="workspace-secondary" disabled={busy} onClick={() => void run(() => progressOrder(user!.id, order.id, "cancelled"), "Order declined.")}>Decline</button>
                  </>}
                  {order.status === "accepted" && <button className="market-primary" disabled={busy} onClick={() => void run(() => progressOrder(user!.id, order.id, "ready"), "Order ready for pickup.")}>Ready for pickup</button>}
                </div>} />
              ))}</div>
            ) : <p>No incoming orders yet.</p>}
          </>
        )}
      </main>
    </MarketplaceShell>
  );
}

export function DeliveryDashboard() {
  const { user, ready, roles } = useAccount();
  const qc = useQueryClient();
  const allowed = roles.includes("delivery");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const orders = useQuery({
    queryKey: ["private", "deliveries", user?.id],
    enabled: Boolean(user) && allowed,
    queryFn: () => listDeliveryOrders(user!.id),
  });
  const riders = useQuery({
    queryKey: ["private", "riders", user?.id],
    enabled: Boolean(user) && allowed,
    queryFn: () => listRiders(user!.id),
  });

  async function run(action: () => Promise<unknown>, success: string) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await action();
      setMessage(success);
      await qc.invalidateQueries({ queryKey: ["private"] });
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (ready && !user) return <SignInGate title="Delivery team" />;
  const orderRows = orders.data ?? [];
  return (
    <MarketplaceShell>
      <main className="workspace-main">
        <div className="workspace-heading"><span className="eyebrow">GEBETA DISPATCH</span><h1>Delivery team<em>.</em></h1><p>Assign riders, confirm pickup, and mark completed deliveries.</p></div>
        {!ready ? <p role="status">Checking access…</p> : !allowed ? (
          <section className="workspace-card"><h2>Delivery access required</h2><p>This workspace is available to delivery accounts. Sign in with a delivery profile to manage dispatch.</p><Link to="/account">Return to my account →</Link></section>
        ) : (
          <>
            <div className="dashboard-stats" aria-label="Delivery statistics">
              <span><strong>{orderRows.length}</strong><small>Active deliveries</small></span>
              <span><strong>{orderRows.filter((order) => order.status === "ready").length}</strong><small>Ready for pickup</small></span>
              <span><strong>{orderRows.filter((order) => order.status === "picked_up").length}</strong><small>On the way</small></span>
              <span><strong>{riders.data?.length ?? 0}</strong><small>Active riders</small></span>
            </div>
            <button className="workspace-secondary" onClick={() => void qc.invalidateQueries({ queryKey: ["private"] })}>Refresh deliveries</button>
            <form className="workspace-card rider-form" onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const data = new FormData(form);
              const riderName = data.get("name"); const riderEmail = data.get("email");
              void run(() => addRider(user!.id, typeof riderName === "string" ? riderName : "", typeof riderEmail === "string" ? riderEmail : ""), "Rider added.").then(() => form.reset());
            }}>
              <h2>Add a local rider</h2>
              <label className="workspace-field">Rider name<input name="name" required minLength={2} maxLength={100} /></label>
              <label className="workspace-field">Rider email<input name="email" type="email" required /></label>
              <button className="market-primary" disabled={busy}>Add rider</button>
              <small className="workspace-muted">This creates a dispatch profile only; it does not create a sign-in account.</small>
            </form>
            {message && <p role="status" className="form-message">{message}</p>}
            {orders.error || riders.error ? <p role="alert">Dispatch could not load. Please refresh.</p> : orders.isPending ? <p role="status">Loading deliveries…</p> : orderRows.length ? (
              <div className="orders-grid">{orderRows.map((order) => (
                <OrderCard key={order.id} order={order} action={<div className="order-actions">
                  <label className="workspace-field">Assigned rider
                    <select aria-label={`Rider for order ${order.id.slice(-8)}`} value={order.rider_id ?? ""} disabled={busy || order.status === "picked_up"} onChange={(event) => { if (event.target.value) void run(() => assignRider(user!.id, order.id, event.target.value), "Rider assigned."); }}>
                      <option value="">Choose an active rider</option>
                      {riders.data?.map((rider) => <option key={rider.id} value={rider.id}>{rider.name}</option>)}
                    </select>
                  </label>
                  {order.status === "ready" && <button className="market-primary" disabled={busy || !order.rider_id} onClick={() => void run(() => progressOrder(user!.id, order.id, "picked_up"), "Pickup confirmed.")}>Confirm pickup</button>}
                  {order.status === "picked_up" && <button className="market-primary" disabled={busy} onClick={() => void run(() => progressOrder(user!.id, order.id, "delivered"), "Delivery completed.")}>Mark delivered</button>}
                </div>} />
              ))}</div>
            ) : <section className="workspace-card"><h2>No active deliveries.</h2><p>Shop-accepted orders appear here when ready for dispatch.</p></section>}
          </>
        )}
      </main>
    </MarketplaceShell>
  );
}
