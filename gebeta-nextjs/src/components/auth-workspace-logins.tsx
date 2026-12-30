import { listSeedAccounts } from "@/services/auth-service";

export function WorkspaceLoginOptions({
  busy,
  onLogin,
}: {
  busy: boolean;
  onLogin: (email: string, password: string) => Promise<void>;
}) {
  return (
    <section className="gd-demo-logins" aria-label="Demo workspaces">
      <strong>Try a demo workspace</strong>
      <p>Browser-only demo accounts · not live authentication</p>
      {listSeedAccounts()
        .filter((account) => account.role !== "customer")
        .map((account) => (
          <button
            key={account.id}
            type="button"
            disabled={busy}
            onClick={() => void onLogin(account.email, account.password)}
          >
            {account.role === "super_admin"
              ? "Super Admin"
              : account.role === "manager"
                ? "Team Manager"
                : account.role === "seller"
                  ? "Business Owner"
                  : "Delivery Partner"}
            <small>{account.email}</small>
          </button>
        ))}
    </section>
  );
}
