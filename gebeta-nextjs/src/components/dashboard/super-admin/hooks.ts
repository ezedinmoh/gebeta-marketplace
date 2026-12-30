import { useCallback, useEffect, useState, type RefObject } from "react";
import { readJson, writeJson } from "@/services/storage";

export type SuperAdminPrefs = {
  collapsed: boolean;
  dark: boolean;
};

const PREFS_KEY = "gebeta.sa.prefs.v1";

const DEFAULT_PREFS: SuperAdminPrefs = {
  collapsed: false,
  dark: false,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseSuperAdminPrefs(raw: unknown): SuperAdminPrefs {
  if (!isRecord(raw)) return DEFAULT_PREFS;
  return {
    collapsed: typeof raw["collapsed"] === "boolean" ? raw["collapsed"] : false,
    dark: typeof raw["dark"] === "boolean" ? raw["dark"] : false,
  };
}

export function useSuperAdminPrefs() {
  const [prefs, setPrefs] = useState<SuperAdminPrefs>(() =>
    parseSuperAdminPrefs(readJson<unknown>(PREFS_KEY, DEFAULT_PREFS)),
  );

  const update = useCallback((patch: Partial<SuperAdminPrefs>) => {
    setPrefs((current) => {
      const next: SuperAdminPrefs = { ...current, ...patch };
      writeJson(PREFS_KEY, next);
      return next;
    });
  }, []);

  return {
    collapsed: prefs.collapsed,
    dark: prefs.dark,
    setCollapsed: (collapsed: boolean) => update({ collapsed }),
    setDark: (dark: boolean) => update({ dark }),
    toggleCollapsed: () => setPrefs((current) => {
      const next: SuperAdminPrefs = { ...current, collapsed: !current.collapsed };
      writeJson(PREFS_KEY, next);
      return next;
    }),
    toggleDark: () => setPrefs((current) => {
      const next: SuperAdminPrefs = { ...current, dark: !current.dark };
      writeJson(PREFS_KEY, next);
      return next;
    }),
  };
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function useFocusTrap(
  containerRef: RefObject<HTMLElement | null>,
  active: boolean,
  onEscape?: () => void,
) {
  useEffect(() => {
    if (!active) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const getFocusable = () => {
      const root = containerRef.current;
      if (!root) return [];
      return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => el.getClientRects().length > 0,
      );
    };

    const focusTimer = window.requestAnimationFrame(() => {
      const root = containerRef.current;
      if (!root) return;
      if (root.contains(document.activeElement)) return;
      const first = root.querySelector<HTMLElement>("[data-autofocus]") ?? getFocusable()[0];
      (first ?? root).focus();
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && onEscape) {
        event.stopPropagation();
        onEscape();
        return;
      }
      if (event.key !== "Tab") return;
      const items = getFocusable();
      if (!items.length) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items.at(-1);
      if (event.shiftKey && (document.activeElement === first || document.activeElement === containerRef.current)) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      previous?.focus();
    };
  }, [active, containerRef, onEscape]);
}

export function useOutsideClick(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  onOutside: () => void,
) {
  useEffect(() => {
    if (!active) return;
    const listener = (event: MouseEvent | TouchEvent) => {
      const target = event.target;
      if (target instanceof Node && ref.current && !ref.current.contains(target)) {
        onOutside();
      }
    };
    document.addEventListener("mousedown", listener);
    document.addEventListener("touchstart", listener);
    return () => {
      document.removeEventListener("mousedown", listener);
      document.removeEventListener("touchstart", listener);
    };
  }, [active, onOutside, ref]);
}

/** Escape a CSV cell value and neutralize leading formula characters for spreadsheet safety. */
export function csvCell(value: string | number | boolean): string {
  const raw = String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export type StoredTableSort = { id: string; direction: "asc" | "desc" } | null;
export type StoredTableView = {
  sort: StoredTableSort;
  hidden: string[];
  pageSize: number;
};

export function parseSavedViewNames(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

export function parseSavedTableView(raw: unknown): StoredTableView | null {
  if (!isRecord(raw)) return null;
  const sortRaw = raw["sort"];
  let sort: StoredTableSort = null;
  if (isRecord(sortRaw) && typeof sortRaw["id"] === "string") {
    if (sortRaw["direction"] === "asc" || sortRaw["direction"] === "desc") {
      sort = { id: sortRaw["id"], direction: sortRaw["direction"] };
    }
  }
  const hiddenRaw = raw["hidden"];
  const hidden = Array.isArray(hiddenRaw)
    ? hiddenRaw.filter((item): item is string => typeof item === "string")
    : [];
  const pageSizeRaw = raw["pageSize"];
  const pageSize =
    pageSizeRaw === 10 || pageSizeRaw === 25 || pageSizeRaw === 50 ? pageSizeRaw : 10;
  return { sort, hidden, pageSize };
}

export function nextViewName(existing: string[]): string {
  let index = 1;
  while (existing.includes(`View ${index}`)) index += 1;
  return `View ${index}`;
}
