import { juices } from "./juices";
export function filterJuices(query: string, category: string) {
  const q = query.trim().toLowerCase();
  return juices.filter(
    (j) =>
      (category === "all" || j.id === category) &&
      `${j.name} ${j.ingredient}`.toLowerCase().includes(q),
  );
}

/** “More to love” is a homepage teaser, not the menu: 8 picks on desktop, the first 6 on phones. */
export const MORE_TO_LOVE_DESKTOP = 8;
export const MORE_TO_LOVE_MOBILE = 6;
export function moreToLovePicks<T extends { available?: boolean }>(catalog: T[]): T[] {
  return catalog.filter((item) => item.available !== false).slice(0, MORE_TO_LOVE_DESKTOP);
}
