# Gebeta Cross-Role Marketplace Integration Plan

## Objective
Connect every customer-impacting operation across Super Admin, Manager, Business Owner/Seller, Delivery Partner and Customer to one authoritative backend/database, with consistent results across Next.js Admin, Next.js customer and Flutter customer applications.

## Repository
`ezedinmoh/gebeta-marketplace` (main)

## Non-negotiable rules
1. One shared backend and authoritative database.
2. Preserve existing UI, UX, navigation and approved workflows.
3. Reuse correct APIs/services; do not duplicate domain logic.
4. Distinguish real DB-backed behavior from local, demo, mock and fixture behavior.
5. Server-side authentication, role authorization and resource ownership checks for every mutation.
6. Atomic, retry-safe state changes; immutable order/financial snapshots.
7. Customer/Admin read models derive from the same authoritative records.
8. Next.js and Flutter must converge on the same state and refresh/cache rules.
9. Do not invent policies. Record unresolved items as `NEEDS_DECISION`.
10. Keep legitimate internal Admin functions internal; do not remove them for lacking a customer screen.

## Evidence labels
`VERIFIED_DB_BACKED`, `PARTIALLY_INTEGRATED`, `FRONTEND_ONLY`, `DEMO_OR_MOCK`, `API_EXISTS_UNVERIFIED`, `MISSING`, `SECURITY_GAP`, `NEEDS_VERIFICATION`, `INTERNAL_ONLY`, `NEEDS_DECISION`.

## Execution order
Phase 0 audit → decisions/contracts → shared backend → Admin/Business Owner integration → Next.js customer → Flutter → cross-role E2E → release. Phase 0 is audit-only; no code changes before review and approval.
