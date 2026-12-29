# 18. Flutter Client Integration Plan

## Purpose

Plan the backend so the existing Gebeta Flutter customer application can integrate with it without requiring a separate backend or duplicating domain logic.

## Phase 0 audit scope

Inspect the actual Flutter project if it is present in the workspace/repository or explicitly available to the agent. If it is not available, do not assume its implementation details. Record the missing access as an audit limitation and list the exact Flutter artifacts needed for a later integration audit (project structure, models, repositories/services, auth flow, API client, cart/checkout/order flows, upload and notification handling).

Inspect and document:
- Current Flutter architecture and state management.
- Existing mock/local data sources and repository boundaries.
- Authentication and token storage approach.
- API client and environment configuration.
- Customer flows: sign-in/sign-up, profile, marketplace, shop/product, cart, checkout, order history/details, tracking, reviews, support, notifications.
- File/image upload and device permissions.
- Push notification and deep-link handling, if present.
- Offline cache and synchronization behavior, if present.

## Backend compatibility requirements

- Use stable JSON types and ISO-8601 UTC timestamps with explicit timezone semantics.
- Use stable IDs; do not rely on array positions or display labels as identifiers.
- Return explicit nullable fields and predictable validation errors.
- Support pagination and filtering for potentially large collections.
- Keep API responses reasonably sized and avoid requiring Flutter to fetch huge nested object graphs.
- Support secure credential storage on mobile and credential rotation/revocation.
- Design uploads with authenticated authorization and clear file constraints.
- Use idempotency keys or equivalent safeguards for checkout/payment/order mutations where appropriate.
- Provide consistent status enums and document allowed transitions.
- Avoid exposing internal database structure or ORM-specific errors in API responses.
- Document compatibility and deprecation policy for API changes.

## Mobile-specific capabilities to evaluate

- Push notification registration and device-token lifecycle.
- Deep links to orders, offers, shops, and support conversations.
- Live delivery tracking and location update frequency/authorization.
- Realtime transport versus polling for order/delivery status.
- Network failure, retry, timeout, and duplicate submission behavior.
- Offline read cache and safe reconciliation; server remains authoritative.
- App version compatibility and minimum supported API version.

## Deliverables

Produce a Flutter integration readiness report that maps each customer feature to:
1. Existing Flutter screen/state/repository (if inspectable).
2. Required shared API endpoint(s).
3. Request/response DTOs.
4. Authentication and authorization requirements.
5. Loading, empty, error, retry, and offline behavior.
6. Realtime/push requirements, if any.
7. Gaps and `NEEDS_DECISION` items.

Do not implement Flutter changes during Phase 0 unless separately authorized. Do not assume the Flutter project is included; verify repository contents and access first.
