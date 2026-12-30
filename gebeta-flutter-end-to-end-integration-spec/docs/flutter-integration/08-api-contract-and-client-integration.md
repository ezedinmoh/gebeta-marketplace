# 08 — API Contract and Flutter Client Integration

## 1. API contract inventory first

Create a machine-readable or Markdown endpoint catalogue containing:
- Method and path.
- Purpose and domain.
- Auth requirement.
- Allowed roles.
- Scope/ownership requirements.
- Query/body schema.
- Response schema.
- Error codes.
- Idempotency behavior.
- Pagination/filter/sort rules.
- Current implementation evidence and test evidence.
- Flutter repository method using it.
- Next.js customer service using it.

Do not invent route names. Existing endpoint names take precedence. Any proposed endpoint must be clearly labelled `PROPOSED` until implemented.

## 2. API conventions

Use the existing project's response conventions if already established. Otherwise define one consistent envelope, validation format, pagination shape, and error mapping across the API.

Recommended principles:
- JSON request/response.
- ISO-8601 timestamps in UTC.
- Stable IDs.
- Explicit enum values.
- Consistent validation errors.
- Safe error messages without stack traces or secrets.
- Correlation/request IDs.
- Cursor or page pagination with deterministic ordering.
- Idempotency keys for checkout and other duplicate-sensitive writes.
- API versioning strategy before public/mobile release.

## 3. Flutter networking

Implement or reuse:
- Central API client.
- Base URL configuration per environment.
- Request/response interceptors.
- Auth header injection.
- Refresh and retry handling.
- Timeout configuration.
- Network connectivity awareness.
- Typed API error mapping.
- Request cancellation where appropriate.
- Safe structured logging with redaction.

Do not log access tokens, refresh tokens, passwords, OTPs, payment receipt private URLs, or sensitive customer data.

## 4. DTO and domain models

- Keep wire DTOs separate from UI presentation models when useful.
- Parse nullable fields defensively.
- Handle unknown enum values without crashing.
- Preserve server IDs and timestamps.
- Do not calculate authoritative totals locally.
- Use explicit mapping for nested order, payment, review, promotion, and delivery data.
- Add serialization/deserialization tests.

## 5. Cache and refresh

Use cache only to improve responsiveness. Define:
- Cacheable public catalog content.
- Customer-private cached content and expiry.
- Invalidation after mutations.
- Pull-to-refresh/manual refresh behavior.
- Offline stale indicators.
- No optimistic UI for irreversible financial or order state unless rollback is correct and visible.

## 6. Uploads

Use backend-issued upload authorization or an existing secure upload endpoint. Validate file type/size server-side. Do not expose Cloudinary secrets or privileged upload credentials in Flutter. Store only file references/metadata in business records.
