"use client";
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "@/lib/navigation";
import { MarketplaceShell } from "./marketplace";
import { useAccount } from "./account-store";
import { LoginPage } from "./auth-pages";
import { phoneSchema } from "@/lib/customer-auth";
import { updateProfile } from "@/services/auth-service";

export function AccountPage() {
  const { user, ready, name, phone, roles, refresh, signOut } = useAccount();
  const [display, setDisplay] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { setDisplay(name); setPhoneNumber(phone); }, [name, phone]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    if (display.trim().length < 2) {
      setMessage("Enter your full name.");
      setError(true);
      return;
    }
    const parsedPhone = phoneSchema.safeParse(phoneNumber);
    if (!parsedPhone.success) {
      setMessage(parsedPhone.error.issues[0]?.message ?? "Enter a valid phone number.");
      setError(true);
      return;
    }
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      await updateProfile(user.id, display, parsedPhone.data);
      await refresh();
      setMessage("Profile saved.");
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Your profile could not be saved. Please try again.");
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    await signOut();
    setBusy(false);
  }

  if (!ready) {
    return <MarketplaceShell><main className="account-main"><p role="status">Checking your account…</p></main></MarketplaceShell>;
  }
  if (!user) return <LoginPage />;

  return (
    <MarketplaceShell>
      <main className="account-main">
        <div className="workspace-heading">
          <span className="eyebrow">YOUR GEBETA</span>
          <h1>Hello, {name || "food lover"}<em>.</em></h1>
          <p>Manage your customer details, bag, orders, and delivery updates.</p>
        </div>
        <section className="workspace-card account-card">
          <p className="workspace-muted">Signed in as {user.email} · {roles.join(", ")}</p>
          <form onSubmit={submit}>
            <label className="workspace-field">Full name
              <input value={display} onChange={(event) => setDisplay(event.target.value)} placeholder="Your full name" required minLength={2} maxLength={100} autoComplete="name" />
            </label>
            <label className="workspace-field">Phone number
              <input value={phoneNumber} onChange={(event) => setPhoneNumber(event.target.value)} placeholder="+251 911 234 567" required type="tel" autoComplete="tel" />
            </label>
            <button className="market-primary" disabled={busy}>Save profile</button>
          </form>
          {message && <p className="form-message" role={error ? "alert" : "status"}>{message}</p>}
          <div className="account-destinations">
            <Link to="/orders">My orders →</Link>
            {roles.includes("seller") && <Link to="/seller">Seller dashboard →</Link>}
            {roles.includes("delivery") && <Link to="/delivery">Delivery team →</Link>}
            <Link to="/cart">Continue to my cart →</Link>
          </div>
          <button className="workspace-secondary" disabled={busy} onClick={() => void logout()}>Sign out</button>
        </section>
      </main>
    </MarketplaceShell>
  );
}
