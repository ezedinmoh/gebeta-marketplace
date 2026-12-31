# 16 — Phased Implementation Breakdown

Keep tasks small and verify each gate before proceeding.

## Phase 0 — Current-source audit only
1. Confirm exact root, Next.js and Flutter branch/HEAD.
2. Re-run route and screen inventory.
3. Inspect actual current API route handlers and OpenAPI.
4. Trace every profile/dashboard component to its service and backend.
5. Trace Flutter widgets → Provider state → repository → API service.
6. Inventory all mock/placeholder/localStorage paths.
7. Verify customer read scoping and data models.
8. Compare direct source with historical audit/implementation reports.
**Gate:** deliver a file-by-file gap matrix; no code changes.

## Phase 1 — Metric and status contract
1. Define parent-checkout-based order counts.
2. Define gross paid, refunds, net spend and month calculations.
3. Define rating metric meaning.
4. Define payment-method card meaning.
5. Define status aggregation for active/completed/cancelled.
6. Define transaction DTO and activity event DTO.
7. Mark unresolved financial policies `NEEDS_DECISION`.
**Gate:** approve definitions before coding.

## Phase 2 — Backend read models and profile endpoints
1. Reuse existing order/payment/refund/notification/support services.
2. Add dashboard summary service/endpoint only if needed.
3. Add profile update endpoint if missing.
4. Add phone-change OTP workflow if missing.
5. Add media upload/persisted asset flow if missing.
6. Add preferences persistence if missing.
7. Add customer transaction/refund read projection if missing.
8. Add account export/delete only with approved retention policy.
**Gate:** service/API tests pass.

## Phase 3 — Next.js customer integration
1. Replace dashboard metric computation with server summary.
2. Remove placeholder data from signed-in dashboard/order views.
3. Connect spending and real transaction list.
4. Connect profile mutations and preferences.
5. Connect support/feedback and notification state.
6. Verify order/payment/refund state refresh.
**Gate:** web shows live DB data and truthful empty/error states.

## Phase 4 — Flutter dashboard and activity
1. Create async dashboard state/repository.
2. Connect profile summary and metrics.
3. Connect parent orders and active operation timeline.
4. Connect payments/refunds and spending.
5. Connect recent activity and notifications.
6. Add loading/error/empty/refresh.
**Gate:** live API data on physical device.

## Phase 5 — Flutter profile and account
1. Profile read/update.
2. Contact verification.
3. Avatar/cover upload.
4. Password/session controls.
5. Privacy/notification preferences.
6. Export/delete account if approved.
**Gate:** cross-client profile consistency.

## Phase 6 — Engagement and support
1. Reviews and moderation visibility.
2. Promotions/coupons.
3. Favorites/followed shops if retained.
4. Support ticket history/replies.
5. Customer feedback persistence.
**Gate:** all records persist and sync.

## Phase 7 — Cross-role verification
Verify seller, delivery, manager and super-admin actions flow to customer-facing statuses without exposing internal controls.

## Phase 8 — Hardening and release
Security, cache isolation, partial refunds, empty states, offline handling, tests, typecheck/analyzer/build and physical device E2E.
