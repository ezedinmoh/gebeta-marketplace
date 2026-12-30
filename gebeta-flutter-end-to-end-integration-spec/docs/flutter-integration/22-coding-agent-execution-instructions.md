# 22 — Coding Agent Execution Instructions

## Mission

Execute the complete Gebeta Flutter customer integration with the existing Next.js backend and close customer-facing gaps exposed by Admin workflows. Work from the actual repositories and this specification.

## Mandatory behavior

1. Start with Phase 0 audit only. Do not implement code before the audit is complete and reviewed.
2. Inspect current Next.js customer and Admin implementations, current backend, and actual Flutter project.
3. Treat the previous Next.js audit as historical baseline, not current truth.
4. Trace each customer workflow to its endpoint and persistence.
5. Trace every Admin action to its customer-visible effect.
6. Add missing customer functionality to Flutter and, where missing, the Next.js customer website.
7. Keep Admin management/moderation/operational controls. Do not delete legitimate internal-only Admin functionality.
8. Reuse existing APIs and services. Correct shared backend logic once; do not create Flutter-only backend rules.
9. Preserve existing UI/UX, navigation, features, and interactions unless an explicit missing customer capability must be added.
10. Do not invent business policies. Use `NEEDS_DECISION`.
11. Keep Direct Payment only. Do not add or claim Chapa integration.
12. Keep seller catalog pricing separate from Gebeta fees.
13. Keep payment authority with Gebeta; sellers are read-only for payment status.
14. Implement one parent customer order, seller child orders, and one centralized payment.
15. Use server-side authorization for every protected operation.
16. Never expose secrets or ask the user to paste secrets into chat.
17. Do not silently replace the existing Flutter architecture or add unrelated refactors.
18. Run and report real tests; distinguish source inspection, unit tests, integration tests, and device E2E.
19. Work in small phases with explicit deliverables and stop at each approval gate.
20. Keep documentation synchronized with implementation.

## Required Phase 0 report

Provide:
- Confirmed repository paths and Git state.
- Full customer route/screen inventory.
- Admin role/action inventory.
- Existing API endpoint catalogue.
- Existing auth verification.
- Feature bridge matrix.
- Missing customer-side functionality.
- Flutter architecture and mock inventory.
- Data ownership and source-of-truth map.
- Open decisions.
- Recommended dependency-ordered implementation plan.
- Exact source paths and evidence for every major finding.

Do not begin implementation until approval.

## Implementation reporting format

For each task:
- Objective.
- Existing behavior and evidence.
- Files inspected.
- Files changed.
- API contract reused/added.
- Backend logic and persistence.
- Role/ownership enforcement.
- Customer UI integration.
- Tests executed and actual results.
- Known limitations and `NEEDS_DECISION`.
- Regression assessment.

## Definition of done

A workflow is done only when it works end-to-end across the relevant customer and Admin roles, uses the shared backend/database, is secure, preserves existing product behavior, and has test evidence. An API endpoint or a screen wired to a mock response alone is not completion.
