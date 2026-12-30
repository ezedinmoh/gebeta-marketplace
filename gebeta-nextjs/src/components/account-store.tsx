import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getCurrentAccount, signOut as signOutAccount, toPublicUser } from "@/services/auth-service";
import type { User, Role } from "@/services/types";

type Account = {
  user: User | null;
  ready: boolean;
  roles: Role[];
  name: string;
  phone: string;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const Context = createContext<Account | null>(null);

export function AccountProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [roles, setRoles] = useState<Role[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const queryClient = useQueryClient();

  const refresh = useCallback(async () => {
    const account = await getCurrentAccount();
    setUser(toPublicUser(account));
    setName(account?.name ?? "");
    setPhone(account?.phone ?? "");
    setRoles(account?.roles ?? []);
    setReady(true);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const signOut = useCallback(async () => {
    await signOutAccount();
    queryClient.removeQueries({ queryKey: ["private"] });
    await refresh();
  }, [queryClient, refresh]);

  const value = useMemo(() => ({ user, ready, roles, name, phone, refresh, signOut }), [user, ready, roles, name, phone, refresh, signOut]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useAccount(): Account {
  const value = useContext(Context);
  if (!value) throw new Error("AccountProvider is required");
  return value;
}
