# 13 — API Boundary and Contract Plan

## Objective

Define a consistent, secure server API for the customer application and all administrative roles.

## Architecture

1. Existing pages/components remain the presentation layer.
2. Client-side API/query functions call Next.js Route Handlers.
3. Route handlers authenticate, validate and call application services.
4. Application services enforce domain rules and transactions.
5. Repositories access Prisma/SQLite.
6. Infrastructure adapters handle files, payment, email, notifications, location and realtime.

Client components must not import Prisma or server-only modules.

## API conventions

- Use resource-oriented paths and correct HTTP methods.
- Validate request bodies, params and query strings with schemas.
- Derive the actor from the server session.
- Enforce authorization and resource scope on every operation.
- Use consistent error codes and safe error messages.
- Paginate collection endpoints.
- Use idempotency keys for checkout, payment callbacks and other retry-sensitive operations.
- Avoid exposing database internals or private fields.
- Define API contracts before connecting UI call sites.

## Candidate API groups

| Group | Candidate operations |
|---|---|
| Auth | register, login, logout, session, verify, recover/reset |
| Customer | profile, addresses, preferences |
| Businesses | public list/detail, owner management, applications, approval |
| Branches | list/detail, owner management, availability |
| Catalog | categories, product list/detail, search, product management |
| Inventory | availability, stock updates, movement history |
| Reviews | public list, submit, edit/delete if allowed, report, moderate |
| Promotions | public offers, shop/product offers, validate coupon, admin management |
| Cart | get, add, update, remove, merge guest cart |
| Checkout | quote, validate, create order |
| Orders | customer list/detail/cancel, business queue/update |
| Payments | initiate, status, receipt submit, verify, callback/webhook |
| Refunds | request, review, execute, status |
| Deliveries | available, assign, accept, update, location, history |
| Notifications | list, read, preferences |
| Support | create ticket, messages, reply, status |
| Admin | role-specific operational endpoints and reports |

These are candidates; do not create endpoints without confirming actual workflow needs.

## Route handler requirements

- Keep handlers thin.
- Parse and validate input.
- Authenticate actor.
- Call application service.
- Return safe DTOs.
- Map known domain errors to HTTP responses.
- Never duplicate business rules in route handlers.
- Avoid broad generic endpoints that bypass domain authorization.

## Client integration

- Introduce typed API clients and query/mutation hooks.
- Replace local-store reads/writes incrementally by domain.
- Preserve loading, empty, error and success states.
- Keep UI design unchanged.
- Invalidate/refetch relevant queries after mutations.
- Use polling initially where necessary; add realtime only when justified.


## Mandatory Next.js + Flutter shared API requirement

The API layer is the single integration boundary for both the Next.js customer website and Flutter mobile application. Define transport-independent application services behind the API. Next.js Route Handlers must remain thin adapters and Flutter must call the same documented endpoints. Do not create Flutter-specific duplicate business endpoints unless a genuinely different transport capability is required and the shared domain operation remains the same.

Plan a versioned REST/JSON contract (`/api/v1/*`) and an OpenAPI 3.1 specification as the shared source of truth. Include:
- Stable DTOs and ISO-8601 UTC timestamps
- Standard error envelope: `{ code, message, fieldErrors?, requestId }`
- Dual-transport authentication: `HttpOnly` cookie session for Next.js web, `Authorization: Bearer <accessToken>` + rotating refresh token for Flutter mobile — both backed by one unified `AuthService`
- Pagination, filtering, and sorting contracts
- Idempotency keys (`Idempotency-Key` header) for checkout/payment/order mutations
- Authenticated file upload flows (receipts, avatars, product media)
- Rate limiting and backward compatibility / deprecation policy
- Client consumer tags (`nextjs`, `flutter`, or `both`) for every endpoint
