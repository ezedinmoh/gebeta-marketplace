# 03 — Role and Permission Matrix

For every resource/action record role, action, global or scoped access, business/branch ownership, server authorization, API guard, DB constraints, audit event, and allow/deny tests.

## Scope principles
- Super Admin: platform-wide only according to explicit permissions.
- Manager: only explicitly granted permissions; do not assume Super Admin parity.
- Business Owner/Seller: own/assigned businesses and branches only.
- Delivery Partner: eligible/assigned deliveries and own delivery profile only.
- Customer: own account, orders, payments, reviews, support and notifications only.

## Negative tests
- Seller A cannot read or mutate Seller B's products, branches, orders, reviews or finance records.
- Rider cannot update unassigned delivery.
- Customer cannot moderate reviews or access another customer's records.
- Manager cannot invoke Super Admin-only actions.
- Suspended business cannot accept new orders.
- Client-supplied role, ownerId or businessId cannot override server-derived identity/scope.
- Unauthenticated requests cannot mutate protected records.

Client-side dashboard policy is UX only; server-side authorization is mandatory on every protected API and domain mutation.
