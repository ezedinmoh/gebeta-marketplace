# 07 — Recommended Corrections

Prioritized exact corrections to apply to the planning package **before** Phase 1 begins:

1. **Merge nested addendum fragments (`Critical`):** Merge `gebeta-backend-implementation-plan/docs/backend-planning/{11,13,14,15}-*.md` into the canonical root files `11`, `13`, `14`, and `15`, then remove the duplicate fragment folder.
2. **Standardize package path (`High`):** Choose one canonical root (`docs/backend-planning/` or `gebeta-backend-implementation-plan/`) and update `README.md`, `START-HERE-PROMPT.md`, and `PHASE-0-AUDIT-TASK.md`.
3. **Update `PHASE-0-AUDIT-TASK.md` (`High`):** Add `17-shared-backend-nextjs-flutter-architecture.md`, `18-flutter-client-integration-plan.md`, and an inspection of `gebeta-flutter/` as explicit Phase 0 requirements.
4. **Specify dual-transport auth & `/api/v1/` contract (`Critical`):** Document HttpOnly cookie (Next.js web) + rotating Bearer/refresh token (Flutter), OpenAPI 3.1 generation, standard error envelope, and pagination in `13` and `14`.
5. **Expand `12-proposed-database-domain-model.md` (`Medium`):** Add `RefreshToken`, `DeviceToken`, and `IdempotencyKey` entities to support mobile auth, push notifications, and retry-safe mutations.
6. **Lock `DEC-01`–`DEC-12` (`High`):** Resolve entity naming (`vendor`/`business`/`shop`), receipt verification role scope, guest checkout, and polling vs SSE/WebSocket before writing the Prisma schema.
