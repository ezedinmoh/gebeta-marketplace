# 17 — Data Consistency and Cross-Role Workflows

## 1. Source of truth

For every domain entity, define one authoritative database record. Role dashboards and customer clients are views over shared records, not separate copies.

## 2. Required cross-client scenarios

A. Customer registers on web → logs into Flutter with same account.
B. Customer updates profile/address in Flutter → Next.js reflects same data.
C. Business Owner updates product name/price/stock → Next.js and Flutter show same values.
D. Super Admin approves a shop → shop becomes discoverable to eligible customers.
E. Business Owner creates an offer → customer sees the published eligible offer.
F. Customer submits a review → authorized Admin sees same review; moderation changes customer-visible state.
G. Customer creates a multi-seller order in Flutter → one parent order appears on web and seller-specific child orders appear in correct dashboards.
H. Business Owner updates preparation status → customer order timeline updates.
I. Admin verifies/rejects payment receipt → customer and seller see appropriate status.
J. Delivery Partner updates assignment/status/location → customer tracking and Admin operations reflect same event.
K. Customer creates support ticket → authorized staff sees and responds; customer receives public reply.
L. Admin sends customer-facing broadcast → eligible customers receive it according to targeting/preferences.

## 3. Consistency controls

- Database transactions for multi-record mutations.
- Idempotency for checkout, payment submission, webhook/event processing, and duplicate-sensitive actions.
- Explicit status transition validation.
- Optimistic concurrency/version checks where simultaneous updates are possible.
- Audit/event history for important changes.
- Cache invalidation after mutations.
- Avoid stale local mock data overwriting server state.
- Do not claim real-time updates unless transport is implemented; polling is acceptable if documented.

## 4. No divergent logic

Pricing, promotion eligibility, review rules, order status, payment state, and delivery transitions are calculated/validated server-side. Flutter and Next.js render returned state.
