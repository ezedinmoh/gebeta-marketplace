# 02 — Architecture Validation (Next.js + Flutter)

## Verified Workspace Reality

- `gebeta-nextjs/` — Next.js `^15.3.0`, React `^19.2.0`, TypeScript `^5.8.3` (99 `page.tsx`, 63 services, 0 API routes, `localStorage` persistence).
- `gebeta-flutter/` — **Present in workspace!** `gebeta_customer` (`pubspec.yaml`), Dart SDK `^3.14.4`, `provider`, `go_router`, `shared_preferences`, `file_picker`, `http`, `share_plus`. **No** `flutter_secure_storage`, push SDK, or WebSocket client installed.

## Shared-Backend Requirement Assessment

| Requirement | Plan Status | Issue / Finding | Severity | Blocking? |
|---|---|---|---|---|
| One authoritative database | Specified (`12`, `17`) | Consistent conceptually; missing `DeviceToken` / `RefreshToken` entities for Flutter. | Medium | No |
| One auth & authz system | Underspecified (`17`, `18`) | Next.js web typically uses `HttpOnly` cookies; Flutter requires secure token/refresh lifecycle (`Authorization: Bearer` + rotation + revocation). Plan does not specify a unified dual-transport auth architecture. | **Critical** | **Yes** |
| Shared business logic & domain services | Specified (`17`) | Correctly requires thin Route Handlers calling framework-independent domain services. | Low | No |
| Versioned REST/JSON APIs (`/api/v1/*`) | Fragmented (`13` vs nested `13`) | Root `13` does not contain the mandatory addendum in nested `docs/backend-planning/13`. | **Critical** | **Yes** |
| Consistent customer data across web & mobile | Specified (`17`) | Requires server-authoritative cart, orders, reviews, and notifications; currently both clients rely on local storage. | High | No |
| Secure mobile auth & token lifecycle | Partially noted (`18`) | `gebeta-flutter/pubspec.yaml` uses `shared_preferences` (unencrypted), not Keychain/Keystore secure storage. | High | No |
| Uploads, notifications, GPS, realtime | High-level only (`11`, `18`) | Missing concrete upload flow (multipart vs presigned), push provider adapter, and polling vs SSE/WebSocket decision. | Medium | No |
| Future scalability & additional clients | Supported (`17`) | OpenAPI + thin adapters cleanly support future rider/admin mobile apps. | Low | No |

## Architectural Recommendation

Keep domain services in a pure TypeScript layer (`src/server/domain/*` or a dedicated API package) completely free of Next.js imports (`next/headers`, `next/server`, React), exposed through **versioned `/api/v1/*` JSON endpoints** with an explicit **OpenAPI 3.1** specification. Support both cookie-based sessions (web) and opaque/JWT Bearer + refresh tokens (Flutter) via one unified `AuthService`.
