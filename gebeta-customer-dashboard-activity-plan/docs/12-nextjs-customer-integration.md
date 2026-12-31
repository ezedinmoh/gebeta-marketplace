# 12 — Next.js Customer Integration

## Existing service/component files to preserve

- `src/components/profile-home.tsx`
- `src/components/profile-shell.tsx`
- `src/components/profile-orders.tsx`
- `src/components/profile-spending.tsx`
- `src/components/profile-settings.tsx`
- `src/services/checkout-service.ts`
- `src/services/auth-service.ts`
- `src/lib/profile.ts`
- `src/lib/gebeta-api.ts`
- `src/lib/api-client.ts`
- `src/components/account-store.tsx`

## Required work

1. Replace profile dashboard's client-derived financial aggregates with authoritative backend summary data.
2. Ensure total orders counts parent checkouts.
3. Replace placeholder transaction rows with actual Payment/Refund records.
4. Remove `getPlaceholderProfile`/`getPlaceholderOrders` fallback from authenticated customer data paths.
5. Distinguish empty API response from API failure. Empty means empty; error means show retry/error state, never sample data.
6. Connect profile name/phone/avatar/cover/preferences to backend.
7. Keep change-password API integration and verify session behavior.
8. Fix or replace delete-account flow with a real secure server endpoint.
9. Replace local feedback with support/feedback API.
10. Ensure account export uses server-authoritative profile/orders/payments/reviews/support data and excludes secrets.
11. Invalidate React Query caches after profile/order/payment/review/support/notification mutations.
12. Preserve all page layouts, components, labels, routes and responsive behavior.

## Financial correctness

Do not calculate from seller child orders in a way that duplicates a parent checkout payment. Use server aggregates. TransactionList should map actual payments/refunds and filter by real status/type.
