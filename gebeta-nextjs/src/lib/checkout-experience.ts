/** Search belongs to discovery, never to checkout or account journeys. */
export function discoverySearchEnabled(pathname: string): boolean {
  return (
    ["/", "/menu", "/shops"].includes(pathname) || /^\/(shop|product)\/[^/]+\/?$/.test(pathname)
  );
}

export const focusedEntryPaths = ["/welcome", "/login", "/create-account", "/verify-email", "/forgot-password", "/reset-password", "/account-created", "/auth/callback"] as const;
export function focusedEntryPage(pathname: string): boolean {
  return focusedEntryPaths.some((path) => pathname === path || pathname === `${path}/`);
}
