# 01 — Scope and Architecture

## Roles
- Super Admin (`super_admin`), Manager (`manager`), Business Owner/Seller (currently may use `seller`), Delivery Partner (`delivery`), Customer. Verify actual role identifiers and permission definitions in source.

## Target architecture
All clients → versioned API boundary → shared server-side domain services → Prisma/database. Clients are not sources of business truth. Existing Next.js backend serves both Next.js and Flutter.

## Definition of integrated
For each action, trace: UI control → handler → API → server domain service → authentication/authorization → resource ownership → DB read/write → audit/event → Admin/owner/customer read models → cache invalidation/refetch → tests.

A button, route, API wrapper, Prisma model or isolated test does not prove end-to-end integration.

## Domains
Business and seller lifecycle; branches; products/categories/inventory; reviews/ratings/moderation; promotions/coupons/campaigns; orders/payments/refunds/delivery; support/notifications; analytics/audit.

## Out of scope unless approved
UI redesign, new payment providers, wallet/saved payment instruments, invented branch policies, altered commission/settlement/promotion funding, and deletion of legitimate internal Admin capabilities.

## Terminology
Audit business/shop/vendor/seller/branch terminology and select canonical domain concepts based on current schema and behavior. Avoid duplicate entities for the same concept.
