import { createContext, useContext, useEffect, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import type { CartItem } from "@/lib/juices";
import { mergeGuestIntoAccount, readShopping, writeShopping } from "@/services/shopping-service";
import type { ShoppingState } from "@/services/types";
import { useAccount } from "./account-store";

type Store = ShoppingState & {
  setCart: Dispatch<SetStateAction<CartItem[]>>;
  setFavorites: Dispatch<SetStateAction<string[]>>;
  setOrderedName: Dispatch<SetStateAction<string>>;
  setHasOrder: Dispatch<SetStateAction<boolean>>;
  claimCoupon: (id: string) => void;
  toggleFollow: (id: string) => void;
};

const ShoppingContext = createContext<Store | null>(null);

export function ShoppingProvider({ children }: { children: ReactNode }) {
  const { user, ready } = useAccount();
  const userId = user?.id;
  const [state, setState] = useState<ShoppingState>(() => readShopping());
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!ready) return;
    setLoaded(false);
    setState(userId ? mergeGuestIntoAccount(userId) : readShopping());
    setLoaded(true);
  }, [ready, userId]);

  useEffect(() => {
    if (!loaded || !ready) return;
    writeShopping(userId, state);
  }, [loaded, ready, userId, state]);

  const value = useMemo<Store>(() => ({
    ...state,
    setCart: (update) => setState((current) => ({ ...current, cart: typeof update === "function" ? update(current.cart) : update })),
    setFavorites: (update) => setState((current) => ({ ...current, favorites: typeof update === "function" ? update(current.favorites) : update })),
    setOrderedName: (update) => setState((current) => ({ ...current, orderedName: typeof update === "function" ? update(current.orderedName) : update })),
    setHasOrder: (update) => setState((current) => ({ ...current, hasOrder: typeof update === "function" ? update(current.hasOrder) : update })),
    claimCoupon: (id) => setState((current) => current.claimedCoupons.includes(id) ? current : { ...current, claimedCoupons: [...current.claimedCoupons, id] }),
    toggleFollow: (id) => setState((current) => ({
      ...current,
      followedStores: current.followedStores.includes(id)
        ? current.followedStores.filter((item) => item !== id)
        : [...current.followedStores, id],
    })),
  }), [state]);

  return <ShoppingContext.Provider value={value}>{children}</ShoppingContext.Provider>;
}

export function useShopping(): Store {
  const store = useContext(ShoppingContext);
  if (!store) throw new Error("ShoppingProvider is required");
  return store;
}
