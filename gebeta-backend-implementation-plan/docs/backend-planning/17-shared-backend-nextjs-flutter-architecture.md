# 17. Shared Backend Architecture: Next.js + Flutter

## Objective

Gebeta has two customer-facing clients:
- Next.js customer website.
- Flutter customer mobile application (Android/iOS).

Both clients must use **one centralized backend system**. This is a foundational requirement, not a later integration.

```text
Next.js Customer Website ─┐
                          ├── Shared API Backend ── Shared Database
Flutter Customer App ─────┘
```

## Architecture requirements

1. Both clients consume the same framework-independent HTTP API, using documented JSON request/response contracts.
2. Authentication, authorization, validation, business rules, pricing, promotions, order lifecycle, payment state, delivery state, and data ownership are enforced server-side and shared.
3. Next.js UI components and Flutter widgets must not contain authoritative business rules or access the database directly.
4. Next.js Route Handlers (if used) are thin transport adapters only. They must call shared server-side application/domain services; they must not become a second implementation of business logic.
5. The backend must not depend on browser cookies, localStorage, React state, or Next.js-only runtime assumptions for core operations.
6. Design APIs for mobile networking realities: explicit timeouts, retry-safe operations, idempotency for sensitive mutations, pagination, stable identifiers, predictable errors, and backward-compatible versioning.
7. Keep client-specific presentation and navigation separate. Both clients may have different UI/UX while using the same domain behavior and records.
8. Do not create a separate Flutter database or duplicate backend. Local Flutter caching/offline queues may be considered only as client-side resilience and must reconcile with server authority.

## Required investigation in Phase 0

Inspect the actual repository and determine:
- Whether the current Next.js app contains server-only modules, route handlers, server actions, client-only service code, browser storage dependencies, or direct database assumptions.
- Which existing services can become shared application/domain services and which are presentation/client adapters.
- Whether authentication is cookie-only, token-based, or coupled to browser state.
- How a Flutter client can securely authenticate, refresh/revoke credentials, upload files, paginate, and receive updates.
- Which workflows need real-time updates or push notifications and which can use ordinary API polling.
- Whether CORS, CSRF, cookie policy, rate limiting, request validation, and API versioning are needed for the intended deployment.
- What deployment topology is suitable for one API backend serving web and mobile clients.

## API contract expectations

For each endpoint, document:
- Method and versioned path.
- Authentication and required permission.
- Request schema and validation rules.
- Response schema and stable error codes.
- Pagination/filter/sort behavior where relevant.
- Idempotency and concurrency behavior for mutations.
- Whether the endpoint is used by Next.js, Flutter, or both.
- Example request/response suitable for a Flutter developer.

Prefer OpenAPI (or an equivalent machine-readable contract) as the shared source of truth. Do not invent endpoint contracts before verifying actual workflows and requirements.

## Acceptance criteria

- A single backend owns all authoritative business operations and records.
- Next.js and Flutter use the same API contracts for shared customer capabilities.
- The same account can access consistent profile, cart, orders, reviews, payments, notifications, and delivery information from either client, subject to verified product requirements.
- A change made through one client is visible through the other after normal synchronization.
- No business rule is independently reimplemented in either client.
- API documentation and integration tests demonstrate both clients can use the same endpoints.
