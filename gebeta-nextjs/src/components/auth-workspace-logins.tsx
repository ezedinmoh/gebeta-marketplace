"use client";

/**
 * DEV-ONLY quick role switcher for testing real Neon accounts locally.
 * Automatically hidden in production builds (`NODE_ENV === "production"`).
 */
const DEV_TEST_ACCOUNTS = [
  { role: "Super Admin", email: "gebetamarketplace@gmail.com", password: process.env.NEXT_PUBLIC_DEV_ADMIN_PASS ?? "@SuperAdmin" },
  { role: "Team Manager", email: "gebetamanager@gmail.com", password: process.env.NEXT_PUBLIC_DEV_MANAGER_PASS ?? "@GebetaManager" },
  { role: "Delivery Partner", email: "gebetadelivery@gmail.com", password: process.env.NEXT_PUBLIC_DEV_DELIVERY_PASS ?? "@GebetaDelivery" },
  { role: "Seller · Fresh Press Addis", email: "freshpress@gebetamarketplace.com", password: process.env.NEXT_PUBLIC_DEV_SELLER1_PASS ?? "@FreshPress2027" },
  { role: "Seller · Habesha Kitchen", email: "habeshakitchen@gebetamarketplace.com", password: process.env.NEXT_PUBLIC_DEV_SELLER2_PASS ?? "@HabeshaKitchen2027" },
  { role: "Seller · Burger House", email: "burgerhouse@gebetamarketplace.com", password: process.env.NEXT_PUBLIC_DEV_SELLER3_PASS ?? "@BurgerHouse2027" },
  { role: "Seller · Slice & Co.", email: "sliceandco@gebetamarketplace.com", password: process.env.NEXT_PUBLIC_DEV_SELLER4_PASS ?? "@SliceAndCo2027" },
  { role: "Seller · Kaffa Roasters", email: "kaffaroasters@gebetamarketplace.com", password: process.env.NEXT_PUBLIC_DEV_SELLER5_PASS ?? "@KaffaRoasters2027" },
  { role: "Seller · Sweet Addis", email: "sweetaddis@gebetamarketplace.com", password: process.env.NEXT_PUBLIC_DEV_SELLER6_PASS ?? "@SweetAddis2027" },
] as const;

export function WorkspaceLoginOptions({
  busy,
  onLogin,
}: {
  busy: boolean;
  onLogin: (email: string, password: string) => Promise<void>;
}) {
  if (process.env.NODE_ENV === "production") {
    return null;
  }

  return (
    <section className="gd-demo-logins" aria-label="Local testing accounts">
      <strong>Local testing · Switch role</strong>
      <p>Development only (hidden in production) · real Neon PostgreSQL auth</p>
      {DEV_TEST_ACCOUNTS.map((account) => (
        <button
          key={account.email}
          type="button"
          disabled={busy}
          onClick={() => void onLogin(account.email, account.password)}
        >
          {account.role}
          <small>{account.email}</small>
        </button>
      ))}
    </section>
  );
}
