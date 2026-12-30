"use client";

import React from "react";
import NextLink, { type LinkProps as NextLinkProps } from "next/link";
import {
  usePathname,
  useSearchParams,
  useRouter as useNextRouter,
  useParams as useNextParams,
  redirect as nextRedirect,
  notFound as nextNotFound,
} from "next/navigation";

export { nextNotFound as notFound };

export type SearchValue = Record<string, unknown>;

export interface RouterTarget {
  to?: string;
  href?: string;
  params?: Record<string, string | number | undefined>;
  search?: SearchValue | ((prev: SearchValue) => SearchValue) | boolean;
  hash?: string;
  replace?: boolean;
  resetScroll?: boolean;
  state?: unknown;
}

export function buildHref(
  to: string | undefined,
  params?: Record<string, string | number | undefined>,
  search?: SearchValue | ((prev: SearchValue) => SearchValue) | boolean,
  currentSearch?: URLSearchParams,
  hash?: string,
): string {
  let path = to ?? "/";

  if (params && typeof params === "object") {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) {
        path = path.replace(`$${key}`, encodeURIComponent(String(value)));
        path = path.replace(`[${key}]`, encodeURIComponent(String(value)));
      }
    }
  }

  let resolvedSearch: SearchValue | undefined;
  if (typeof search === "function") {
    const prev: SearchValue = {};
    if (currentSearch) {
      currentSearch.forEach((v, k) => {
        prev[k] = v;
      });
    }
    resolvedSearch = search(prev);
  } else if (search && typeof search === "object") {
    resolvedSearch = search;
  }

  if (resolvedSearch) {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(resolvedSearch)) {
      if (value !== undefined && value !== null && value !== "") {
        qs.set(key, String(value));
      }
    }
    const str = qs.toString();
    if (str) {
      path += (path.includes("?") ? "&" : "?") + str;
    }
  }

  if (hash) {
    path += hash.startsWith("#") ? hash : `#${hash}`;
  }

  return path;
}

export interface LinkProps
  extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">,
    Omit<Partial<NextLinkProps>, "href" | "as"> {
  to?: string;
  href?: string;
  params?: Record<string, string | number | undefined>;
  search?: SearchValue | ((prev: SearchValue) => SearchValue) | boolean;
  hash?: string;
  activeProps?: React.AnchorHTMLAttributes<HTMLAnchorElement>;
  activeOptions?: { exact?: boolean };
  resetScroll?: boolean;
  preload?: string | boolean;
  state?: unknown;
}

export const Link = React.forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  {
    to,
    href,
    params,
    search,
    hash,
    replace,
    activeProps: _activeProps,
    activeOptions: _activeOptions,
    resetScroll,
    preload: _preload,
    state: _state,
    children,
    ...rest
  },
  ref,
) {
  const finalHref = href ?? buildHref(to, params, search, undefined, hash);
  return (
    <NextLink
      ref={ref}
      href={finalHref}
      replace={replace}
      scroll={resetScroll}
      {...rest}
    >
      {children}
    </NextLink>
  );
});

export function useNavigate(_opts?: unknown) {
  const router = useNextRouter();
  return React.useCallback(
    (opts: RouterTarget) => {
      const currentSearch =
        typeof window !== "undefined" ? new URLSearchParams(window.location.search) : undefined;
      const target = opts.href ?? buildHref(opts.to, opts.params, opts.search, currentSearch, opts.hash);
      if (opts.replace) {
        router.replace(target, { scroll: opts.resetScroll ?? true });
      } else {
        router.push(target, { scroll: opts.resetScroll ?? true });
      }
    },
    [router],
  );
}

export function useLocation() {
  const pathname = usePathname() ?? "/";
  const searchParams = useSearchParams();
  const searchStr = searchParams ? searchParams.toString() : "";
  const href = searchStr ? `${pathname}?${searchStr}` : pathname;
  const search: SearchValue = {};
  if (searchParams) {
    searchParams.forEach((v, k) => {
      search[k] = v;
    });
  }
  return {
    pathname,
    href,
    search,
    searchStr: searchStr ? `?${searchStr}` : "",
    hash: typeof window !== "undefined" ? window.location.hash : "",
    state: null as unknown,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useSearch<T = Record<string, any>>(_opts?: unknown): T {
  const searchParams = useSearchParams();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const obj: Record<string, any> = {};
  if (searchParams) {
    searchParams.forEach((v, k) => {
      obj[k] = v;
    });
  }
  return obj as T;
}

export function useParams<T = Record<string, string>>(_opts?: unknown): T {
  const params = useNextParams();
  return (params ?? {}) as T;
}

export function useRouter() {
  const router = useNextRouter();
  const pathname = usePathname() ?? "/";
  return {
    navigate: (opts: RouterTarget) => {
      const currentSearch =
        typeof window !== "undefined" ? new URLSearchParams(window.location.search) : undefined;
      const target = opts.href ?? buildHref(opts.to, opts.params, opts.search, currentSearch, opts.hash);
      if (opts.replace) {
        router.replace(target, { scroll: opts.resetScroll ?? true });
      } else {
        router.push(target, { scroll: opts.resetScroll ?? true });
      }
    },
    history: {
      back: () => router.back(),
      forward: () => router.forward(),
      go: (n: number) => {
        if (typeof window !== "undefined") window.history.go(n);
      },
      canGoBack: () => (typeof window !== "undefined" ? window.history.length > 1 : false),
      location: {
        pathname,
        href: pathname,
        state: null as unknown,
      },
    },
    invalidate: () => {
      router.refresh();
    },
    state: {
      location: {
        pathname,
        href: pathname,
        state: null as unknown,
      },
    },
  };
}

export function getRouteApi(_routeId: string) {
  return {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    useSearch: <T = Record<string, any>>(_opts?: unknown) => useSearch<T>(_opts),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    useParams: <T = Record<string, any>>(_opts?: unknown) => useParams<T>(_opts),
  };
}

export function Outlet() {
  return null;
}

export class RedirectError extends Error {
  to: string;
  replace: boolean;
  constructor(target: string, replace = false) {
    super(`NEXT_REDIRECT:${target}`);
    this.to = target;
    this.replace = replace;
  }
}

export function redirect(opts: { to: string; replace?: boolean; search?: SearchValue }) {
  const target = buildHref(opts.to, undefined, opts.search);
  return nextRedirect(target);
}
