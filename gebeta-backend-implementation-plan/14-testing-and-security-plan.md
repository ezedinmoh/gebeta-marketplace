# 14 — Testing and Security Plan

## Objective

Ensure every backend feature works across real customer/admin workflows, not merely as an isolated endpoint.

## Current baseline

The uploaded archive did not contain test/spec files. The package manifest reportedly includes Vitest and Testing Library dependencies, but the agent must verify the actual package and configuration. Do not assume Playwright or a test environment is already configured.

## Test layers

### Unit
- Pricing and discount calculations
- Promotion eligibility
- Order state transitions
- Review eligibility and aggregation
- Delivery assignment rules
- Permission policy
- Input validation

### Integration
- Prisma repository behavior
- SQLite constraints and transactions
- Checkout atomicity
- Promotion usage limits
- Inventory updates
- Payment state changes
- Review moderation
- Delivery assignment concurrency

### API
- Authentication required/optional behavior
- Input validation
- Permission and ownership
- Pagination/filtering
- Safe error responses
- Idempotency
- Rate limiting for sensitive flows

### E2E
Test complete cross-role workflows using the real UI and local backend.

## Mandatory cross-role scenarios

1. Customer registration, verification, login, profile and address management.
2. Business application → Superadmin decision → owner setup → customer shop discovery.
3. Product create/update/stock change → customer listing and checkout availability.
4. Promotion request/approval → customer discovery → coupon application → recorded usage.
5. Customer product/shop review → moderation → customer public review/rating result.
6. Customer order → business processing → delivery assignment → partner updates → customer tracking → completion.
7. Transfer receipt submission → authorized review → customer payment result.
8. Customer support ticket → staff response → customer follow-up.
9. Account/business suspension → correct customer-side access and visibility.
10. Cross-tenant isolation: one owner cannot access another business's records.

## Critical failure/concurrency tests

- Double-submit checkout
- Two customers purchasing final stock
- Coupon usage limit reached concurrently
- Two riders self-assigning the same delivery
- Duplicate payment webhook
- Unauthorized status transition
- Repeated refund request
- Stale session after account suspension
- Malicious ID substitution
- Invalid/expired promotion

## Security baseline

- Password hashing with a suitable modern password hashing algorithm.
- Secure HTTP-only session cookies and appropriate SameSite/Secure settings.
- CSRF protections appropriate to chosen auth/session approach.
- Server-side RBAC and resource ownership checks.
- Rate limiting for login, verification, recovery, coupon attempts and sensitive mutations.
- Input validation and output DTO minimization.
- Safe file upload validation, size limits and content-type checks.
- Secrets only on server.
- Audit logs for sensitive operations.
- No raw passwords, tokens, receipts or payment secrets in logs.
- Avoid exposing customer PII to unrelated roles.
- Validate webhook signatures and idempotency.
- Define retention for location and sensitive records.

## Acceptance

A feature is not complete because an endpoint returns 200. Its real customer/admin workflow, permission boundaries, failure states and persistence must pass tests.


## Shared-client contract and integration testing

Test the same backend endpoints independently of the UI framework. Include contract tests for request/response schemas, authentication and authorization tests for mobile and web clients, cross-client consistency tests (write via one client/API flow and read via the other), token expiry/refresh/revocation tests, duplicate-submit/idempotency tests, and API compatibility tests. Do not treat a successful Next.js browser flow as proof that Flutter can integrate. Verify mobile-safe credential handling (`flutter_secure_storage` instead of `shared_preferences`), password hashing (`argon2`/`scrypt`), rate limiting, CORS/CSRF policy for web, and secure upload authorization.
