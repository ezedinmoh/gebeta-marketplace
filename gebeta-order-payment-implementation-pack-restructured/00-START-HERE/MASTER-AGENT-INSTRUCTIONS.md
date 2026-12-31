# Master Instructions for the Coding Agent

You are implementing Gebeta's existing ordering and payment system. Treat this package as a controlled specification, not permission to rebuild the application.

## First action
Read the root README, architecture, data-flow, API contract checklist and decision register. Then execute only `PHASE-00`. Audit the actual working tree and report findings. Do not edit source code during the audit.

## Implementation rules
1. Work on the current repository, not an assumed archive snapshot. Verify actual project paths and package scripts.
2. Preserve the current UI, UX, styling, navigation, wording and working behavior. No unsolicited improvements or broad refactors.
3. One Next.js backend owns all business rules and database access. Flutter, Next.js customer pages and Admin consume shared backend services/API contracts as appropriate.
4. Use one shared SQLite database for local development and testing. A physical phone must use a reachable development backend URL; `localhost` on the phone is not the developer machine.
5. Treat backend state as authoritative. Client state is presentation/cache only.
6. Never mark a payment paid because a user uploaded a receipt. Only an authorized admin approval or verified provider callback may establish paid status.
7. Enforce ownership and role scope on the server for every read/write. Never trust client-supplied totals, prices, seller IDs, payment states or role claims.
8. Use transactions and idempotency where order/payment creation or state transitions can be repeated or concurrent.
9. Do not invent cancellation, refund, delivery, payment or seller policies. Log `NEEDS_DECISION` and request a decision.
10. Do not implement Chapa as live unless credentials, environment, callback/webhook verification and user approval exist. Keep the provider boundary safe and explicit.
11. Do not introduce mock business behavior into production paths. Tests may use isolated fixtures clearly marked as test-only.
12. Do not start the optional Supabase migration during the core phases.

## Context control
- Execute one consolidated task file at a time.
- Before editing, restate the task objective, relevant existing files, dependencies and acceptance criteria in a short plan.
- Do not reread or execute the original source tasks as separate assignments; they are included inside the consolidated task as requirement references.
- Keep a concise `IMPLEMENTATION-STATE.md` with completed work, current phase/task, changed files, test results, decisions and blockers. Update it at the end of every work package.
- Do not exceed the current task scope. If a dependency is missing, report it instead of silently expanding scope.
- Do not claim completion without actual evidence.

## Work package completion report
For each consolidated task, report: objective; source files inspected; implementation made; API/schema changes; client/admin integration; tests with exact commands and outcomes; security/ownership checks; unresolved decisions; changed files; and remaining risks.

## Approval gates
- Phase 00 audit must be approved before implementation.
- Each phase must pass its exit criteria and receive user approval before the next phase.
- Phase 06 is the current SQLite release gate.
- Phase 07 requires separate explicit approval after Phase 06.
