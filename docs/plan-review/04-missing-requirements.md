# 04 — Missing Requirements

| # | Severity | Area | Missing Requirement | Impact | Status / Action | Blocking? |
|---|---|---|---|---|---|---|
| M-01 | **High** | Mobile Auth & Tokens | Concrete dual-client auth contract (cookie session for Next.js web vs Bearer access + rotating refresh token for Flutter). | Flutter cannot securely authenticate without a non-cookie flow. | `NEEDS_DECISION` + add to `13` & `14`. | **Yes** |
| M-02 | **High** | Concurrency & Transactions | Explicit DB transaction boundaries and optimistic/pessimistic locking rules for inventory decrement, coupon redemption, and order state transitions. | Prevents overselling, double-redemption, and race conditions. | Add to `09`, `12`, and `13`. | No |
| M-03 | **High** | API Contract & OpenAPI | Standardized error envelope (`code`, `message`, `fieldErrors`, `requestId`), pagination cursor/offset contract, and `/api/v1/` prefix. | Needed before Flutter and Next.js can share generated DTOs/clients. | Add to `13`. | **Yes** |
| M-04 | **Medium** | Multi-Branch Isolation | Clear rule on whether `Branch` is first-class in Phase 1 or deferred. | Affects RBAC scope (`manager` / `seller`) and catalog pricing. | `NEEDS_DECISION` (`DEC-02`). | No |
| M-05 | **Medium** | Push & Deep Links | `DeviceToken` lifecycle (register, refresh, revoke on logout) and deep-link route mapping for orders/promos/support. | Required for Flutter notifications (`18`). | Add to `11` & `12`. | No |
| M-06 | **Medium** | Local DB Backups & Reset | Documented SQLite file path, seed/reset command, and migration backup procedure. | Prevents accidental data loss during local development. | Add to `14` & `15`. | No |
| M-07 | **Medium** | Observability & Prod Readiness | Structured logging, request correlation IDs, health check endpoint (`/api/v1/health`), and CORS/rate-limit rules. | Required before staging/production deployment. | Add to `13` & `14`. | No |
| M-08 | **Low** | Flutter Storage Security | `gebeta-flutter/` currently uses `shared_preferences`; document migration to `flutter_secure_storage` for tokens. | Prevents plaintext token storage on Android/iOS devices. | Add to `18`. | No |
