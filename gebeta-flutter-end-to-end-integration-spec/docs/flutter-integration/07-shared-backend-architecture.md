# 07 — Shared Backend Architecture

## 1. Target architecture

Next.js is the existing backend host and API boundary. Both customer clients and the Admin frontend consume the same server-side domain services and database.

```text
Next.js Customer UI ─┐
Flutter Customer App ├── HTTPS / JSON API ── Route Handlers ── Domain Services
Admin Next.js UI ────┘                                      │
                                                    Repositories
                                                          │
                                                One authoritative DB
```

## 2. Layer responsibilities

1. Presentation: existing Next.js and Flutter UI.
2. Transport: versioned Next.js API routes.
3. Authentication: trusted session/token validation.
4. Authorization: role, permission, and resource scope checks.
5. Application services: use cases.
6. Domain policies: pricing, promotions, reviews, order transitions, delivery, refunds.
7. Repositories: persistence queries and transactions.
8. Infrastructure adapters: database, files, email, payments, notifications, GPS, real-time.
9. Database: one authoritative data model.

## 3. Reuse-first rule

Before adding an endpoint:
- Search current API routes.
- Search service implementations.
- Inspect existing auth and request/response conventions.
- Verify endpoint behavior and permissions.
- Reuse correct endpoints.
- Correct shared backend behavior once if incomplete.
- Add a new endpoint only if no suitable contract exists.

Never implement one copy of order logic for Next.js and another for Flutter.

## 4. Database

Current local development target is SQLite. Keep database access server-side. Use existing Prisma setup if present and correct; verify Prisma 7 adapter/configuration from the current project. Keep schema portable toward Neon PostgreSQL.

Do not create a second database for Flutter. Store the SQLite file outside public/static paths and exclude it from Git. Ensure transaction behavior is tested. Production deployment must use a durable supported database; do not assume a local SQLite file is safe across ephemeral or multi-instance hosting.

## 5. Existing auth implementation

Recent work reports existing API routes for registration, verification, login/logout, current session, password recovery/reset, change password, and refresh. Treat this as a verification checklist, not a guarantee. Reuse the actual current implementation if verified. Do not add duplicate auth endpoints.

## 6. Shared domain modules

At minimum audit and support:
- Identity and access.
- Customer profile/address.
- Business/branch.
- Catalog/categories/options/inventory.
- Reviews/moderation.
- Promotions/coupons/campaign content.
- Cart/checkout/pricing.
- Orders/seller sub-orders.
- Centralized payment/receipts/refunds.
- Delivery/assignment/location.
- Notifications.
- Support.
- Audit/governance/reporting.

## 7. Server authority

The server is authoritative for:
- User identity and roles.
- Product availability and stock.
- Price, discounts, fees, delivery quotes, and totals.
- Promotion eligibility and usage.
- Review eligibility and visibility.
- Order creation and status transitions.
- Payment verification and refund state.
- Delivery assignment and lifecycle.
- Notification targeting.
- Ownership and data access.
