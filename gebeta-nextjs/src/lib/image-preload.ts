/** Downloaded and decoded pictures, kept so a product never paints its picture late. */
const decoded = new Map<string, Promise<void>>();

export function preloadImage(src: string | undefined): Promise<void> {
  if (!src || typeof window === "undefined") return Promise.resolve();
  const existing = decoded.get(src);
  if (existing) return existing;
  const image = new Image();
  image.decoding = "async";
  image.src = src;
  const ready = (image.decode ? image.decode() : Promise.resolve()).catch(() => undefined);
  decoded.set(src, ready);
  return ready;
}

/** Resolves once every picture is ready, or after `limit` ms so a slow network never blocks a tap. */
export function preloadImages(sources: Array<string | undefined>, limit = 350): Promise<void> {
  const all = Promise.all(sources.map(preloadImage)).then(() => undefined);
  return Promise.race([all, new Promise<void>((resolve) => window.setTimeout(resolve, limit))]);
}

export function isPreloaded(src: string) {
  return decoded.has(src);
}
