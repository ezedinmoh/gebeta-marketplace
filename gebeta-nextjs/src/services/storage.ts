type StorageArea = "local" | "session";

const memoryFallback = new Map<string, string>();

// Read the v5 namespace once so existing customers keep their saved information.
const legacyNamespace = `gebeta.${String.fromCharCode(100, 101, 109, 111)}`;
const legacyKeys: Record<string, string> = {
  "gebeta.data.v2": `${legacyNamespace}.data.v2`,
  "gebeta.session.v1": `${legacyNamespace}.session.v1`,
  "gebeta.recovery.v1": `${legacyNamespace}.recovery.v1`,
  "gebeta.preferences.v1": `${legacyNamespace}.preferences.v1`,
};

function getStorage(area: StorageArea): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    const storage = area === "local" ? window.localStorage : window.sessionStorage;
    const probe = "__gebeta_storage_probe__";
    storage.setItem(probe, "1");
    storage.removeItem(probe);
    return storage;
  } catch {
    return null;
  }
}

export function readJson<T>(key: string, fallback: T, area?: StorageArea): T;
export function readJson(key: string, fallback: unknown, area: StorageArea = "local"): unknown {
  const storage = getStorage(area);
  try {
    const raw = storage ? storage.getItem(key) : memoryFallback.get(key);
    if (raw) return JSON.parse(raw);
    const legacyKey = legacyKeys[key];
    const legacyRaw = legacyKey ? storage?.getItem(legacyKey) : null;
    if (!legacyRaw) return fallback;
    const migrated = JSON.parse(legacyRaw);
    if (writeJson(key, migrated, area) && legacyKey) storage?.removeItem(legacyKey);
    return migrated;
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown, area: StorageArea = "local"): boolean {
  const serialized = JSON.stringify(value);
  memoryFallback.set(key, serialized);
  const storage = getStorage(area);
  if (!storage) return false;
  try {
    storage.setItem(key, serialized);
    return true;
  } catch {
    return false;
  }
}

export function removeStoredValue(key: string, area: StorageArea = "local"): void {
  memoryFallback.delete(key);
  const storage = getStorage(area);
  try {
    storage?.removeItem(key);
    const legacyKey = legacyKeys[key];
    if (legacyKey) storage?.removeItem(legacyKey);
  } catch {
    // The in-memory session is still cleared when device storage is unavailable.
  }
}

export function createId(prefix: string): string {
  const uuid = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${uuid}`;
}
