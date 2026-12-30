export const STANDARD_PRODUCT_SIZE = "M" as const;

export function resolveSwipeStep(
  deltaX: number,
  deltaY: number,
  elapsedMs: number,
  width: number,
): -1 | 0 | 1 {
  const distanceX = Math.abs(deltaX);
  const distanceY = Math.abs(deltaY);
  if (distanceX < 18 || distanceY > distanceX) return 0;

  // Like Tena: 50 px (or a quarter of a narrow stage) changes product; a quick flick also does.
  const threshold = Math.max(36, Math.min(50, width * 0.25));
  const velocity = distanceX / Math.max(1, elapsedMs);
  if (distanceX < threshold && velocity < 0.3) return 0;
  return deltaX < 0 ? 1 : -1;
}
