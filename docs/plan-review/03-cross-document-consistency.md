# 03 — Cross-Document Consistency Audit

## Issues Found

| # | Severity | Affected Documents | Problem | Why It Matters | Recommended Correction | Blocking? |
|---|---|---|---|---|---|---|
| C-01 | **Critical** | `gebeta-backend-implementation-plan/{11,13,14,15}-*.md` vs `gebeta-backend-implementation-plan/docs/backend-planning/{11,13,14,15}-*.md` | Duplicate, diverged files: the nested `docs/backend-planning/` copies are 5–7 line addendum fragments, NOT full documents. | An agent reading only one location misses either the original spec or the mandatory Next.js/Flutter update. | Merge the 4 fragments into canonical `11`, `13`, `14`, `15` and remove duplicate fragments. | **Yes** |
| C-02 | **High** | `README.md`, `agent-task/START-HERE-PROMPT.md`, `agent-task/PHASE-0-AUDIT-TASK.md` | Prompt references `docs/backend-planning/` at repo root, whereas the package lives in `gebeta-backend-implementation-plan/`. | Causes confusion and inconsistent output paths during automated execution. | Standardize on one canonical path (`docs/backend-planning/` or `gebeta-backend-implementation-plan/`). | No |
| C-03 | **High** | `agent-task/PHASE-0-AUDIT-TASK.md` vs `17` & `18` | `PHASE-0-AUDIT-TASK.md` still only requires 16 docs and omits `17`, `18`, and the Flutter integration readiness report. | Running Phase 0 strictly by `PHASE-0-AUDIT-TASK.md` skips Flutter & shared-backend deliverables. | Update `PHASE-0-AUDIT-TASK.md` to require `17`, `18`, and Flutter audit findings (`gebeta-flutter/`). | **Yes** |
| C-04 | **Medium** | `08`, `12`, `16` | Inconsistent naming across docs: `vendor`, `business`, `shop`, `seller`. | Can cause duplicate DB tables or mismatched DTO field names between Next.js and Flutter. | Lock canonical naming in `DEC-01` before Phase 1 Prisma schema authoring. | No |
| C-05 | **Medium** | `12-proposed-database-domain-model.md` vs `18-flutter-client-integration-plan.md` | `18` requires push device-token registration and token rotation/revocation, which are not listed in `12`. | Schema will miss `DeviceToken` and `RefreshToken` tables if designed strictly from `12`. | Add `DeviceToken`, `RefreshToken`, and `IdempotencyKey` to `12`. | No |
