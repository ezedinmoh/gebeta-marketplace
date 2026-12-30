import { addItem } from "@/lib/juices";
import { emptyShoppingState, getAppData, updateAppData } from "./app-store";
import type { ShoppingState } from "./types";

function normalize(value?: Partial<ShoppingState>): ShoppingState {
  return {
    cart: Array.isArray(value?.cart) ? value.cart : [],
    favorites: Array.isArray(value?.favorites) ? value.favorites.filter((item): item is string => typeof item === "string") : [],
    claimedCoupons: Array.isArray(value?.claimedCoupons) ? value.claimedCoupons.filter((item): item is string => typeof item === "string") : [],
    followedStores: Array.isArray(value?.followedStores) ? value.followedStores.filter((item): item is string => typeof item === "string") : [],
    orderedName: typeof value?.orderedName === "string" ? value.orderedName : "your order",
    hasOrder: value?.hasOrder === true,
  };
}

export function readShopping(userId?: string): ShoppingState {
  return normalize(getAppData().shoppingByUser[userId ?? "guest"]);
}

export function writeShopping(userId: string | undefined, state: ShoppingState): void {
  updateAppData((data) => { data.shoppingByUser[userId ?? "guest"] = normalize(state); });
}

export function mergeGuestIntoAccount(userId: string): ShoppingState {
  const data = getAppData();
  const guest = normalize(data.shoppingByUser["guest"]);
  const account = normalize(data.shoppingByUser[userId]);
  const hasGuestData = guest.cart.length > 0 || guest.favorites.length > 0 || guest.claimedCoupons.length > 0 || guest.followedStores.length > 0;
  if (!hasGuestData) return account;
  const merged: ShoppingState = {
    cart: guest.cart.reduce((cart, item) => addItem(cart, item), [...account.cart]),
    favorites: [...new Set([...account.favorites, ...guest.favorites])],
    claimedCoupons: [...new Set([...account.claimedCoupons, ...guest.claimedCoupons])],
    followedStores: [...new Set([...account.followedStores, ...guest.followedStores])],
    orderedName: account.orderedName === "your order" ? guest.orderedName : account.orderedName,
    hasOrder: account.hasOrder || guest.hasOrder,
  };
  updateAppData((data) => {
    data.shoppingByUser[userId] = merged;
    data.shoppingByUser["guest"] = { ...emptyShoppingState };
  });
  return merged;
}
