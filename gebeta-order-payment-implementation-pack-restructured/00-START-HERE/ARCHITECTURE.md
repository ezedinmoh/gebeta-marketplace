# Architecture and Non-Negotiable Invariants

## System topology
`Flutter customer app` and `Next.js customer website` call the shared `Next.js /api/v1/*` backend. The backend calls shared server-side domain/application services and accesses the one SQLite database. The existing Next.js Admin Dashboard uses the same backend/domain layer and database, with admin-only authorization.

Neither Flutter nor browser code may import Prisma/database modules or access the SQLite file. No client-specific database, duplicate backend or independent business logic is allowed.

## Domain invariants
1. Backend is authoritative for catalog availability, inventory, pricing, promotions, delivery fees, totals, payment method configuration, order/payment state and permissions.
2. One customer checkout containing items from multiple sellers creates one parent customer-facing order and seller-specific child orders/allocations.
3. A consolidated customer payment is associated with the parent order/checkout unless an approved business decision explicitly changes this.
4. Fulfilment state and payment state are separate state machines.
5. Receipt upload/submission means pending verification; it never means paid.
6. Only an authorized admin approval or a verified payment-provider callback can mark payment paid.
7. Customers can access only their own carts, addresses, orders, payments, receipts and notifications.
8. Sellers can access only their own child orders/allocations. Delivery users can access only assigned/authorized delivery information. Admin permissions must be explicit.
9. Order creation and payment transitions must be transactional, idempotent where retryable, and protected against concurrency/replay.
10. Notifications are advisory; persisted domain state is authoritative.
11. Cancellation request, refund approval and completed refund are distinct states/events.
12. No hardcoded payment account details, fake confirmations, secrets in clients, or local storage as authoritative business persistence.

## Current database boundary
SQLite is the single development/test database. Schema changes must use the repository's actual Prisma migration workflow. Do not assume a schema, datasource path or Prisma version: audit first. PostgreSQL/Supabase migration is deferred to optional Phase 07.

## Compatibility
Maintain stable, versioned API contracts for both Flutter and Next.js clients. Shared response/error semantics, pagination and state mapping should be documented. Client-specific presentation can differ, but business outcomes must not.
