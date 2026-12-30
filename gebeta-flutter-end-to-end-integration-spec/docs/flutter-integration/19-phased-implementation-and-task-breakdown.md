# 19 — Phased Implementation and Task Breakdown

Implementation is gated. Finish each phase, attach evidence, and review before proceeding.

## Phase 0 — Repository and feature audit (no code changes)

Tasks:
1. Confirm actual Next.js and Flutter repository paths and Git state.
2. Inventory all Next.js customer routes and workflows.
3. Trace each customer workflow through current service/API/backend/database.
4. Inventory all Admin roles, pages, actions, permissions, and entities.
5. Build the Admin-to-customer bridge matrix.
6. Identify missing customer-side screens/actions.
7. Inventory current Flutter screens, state, models, mocks, and API readiness.
8. Verify auth endpoints and tests in the current repository.
9. Record existing endpoints and contracts.
10. Record unresolved business policies.

Deliverables: audit documents in `audit/`. Gate: user review and approval.

## Phase 1 — Contract and domain alignment

1. Reuse-first endpoint map.
2. Request/response DTO catalogue.
3. Auth/session transport contract.
4. Domain ownership/source-of-truth map.
5. Role/permission and resource-scope matrix.
6. State machines for reviews, promotions, orders, payments, delivery, support.
7. Customer feature gap backlog.
8. Mark `NEEDS_DECISION` items.
Gate: approve contracts and policy decisions.

## Phase 2 — Backend gap corrections

Implement only missing/faulty shared capabilities:
- Unified review records and customer APIs.
- Shop review and aggregate support.
- Promotion publication/discovery/eligibility.
- Campaign/banner/home-section customer queries.
- Customer notification inbox/preferences.
- Support ticket/customer conversation.
- Customer-facing payment status/receipt APIs.
- Consolidated order and delivery read models.
- Any missing authorization, ownership, transaction, or idempotency controls.

Do not duplicate verified endpoints. Run backend tests after each domain.

## Phase 3 — Flutter API foundation

1. Configure environment-specific API base URL.
2. Implement/reuse centralized HTTP client.
3. Implement secure auth/session store.
4. Implement refresh rotation/race handling.
5. Add DTOs and error mapping.
6. Add repositories.
7. Wire dependency injection/state management.
8. Add network and serialization tests.
Gate: auth and API foundation tests pass.

## Phase 4 — Flutter customer account and discovery

1. Auth and profile.
2. Home content.
3. Shops and branches.
4. Catalog/search/categories/filters.
5. Product detail/options.
6. Availability and images.
7. Favorites/following if present.
Gate: web/Flutter same records and customer-safe visibility.

## Phase 5 — Flutter reviews and promotions

1. Product review list/submission.
2. Shop review list/submission.
3. Other review targets only if approved.
4. Promotion/deals discovery.
5. Shop/product offers.
6. Coupon validation and display.
7. Campaign/banner/home content.
Gate: Admin publication/moderation is visible correctly in Flutter and Next.js.

## Phase 6 — Cart, checkout, and orders

1. Preserve existing cart behavior.
2. Connect server quote.
3. Integrate delivery/service fees and promotions.
4. Validate stock/options/branch.
5. Submit idempotent checkout.
6. Render parent order and seller progress.
7. Order history/detail/cancellation where allowed.
Gate: multi-seller cross-role workflow passes.

## Phase 7 — Centralized Direct Payment

1. Integrate existing Direct Payment instructions.
2. Receipt upload if part of current flow.
3. Customer payment status/history.
4. Pending/rejected/paid/refund display.
5. Verify seller read-only payment visibility.
6. Verify Admin-only financial actions.
Gate: no customer or seller can self-approve payment.

## Phase 8 — Delivery and tracking

1. Customer delivery timeline.
2. Assigned partner details.
3. Location/tracking if supported.
4. Delivery issue reporting.
5. Notifications and refresh.
Gate: actual delivery state is server-authoritative; simulator is labelled.

## Phase 9 — Notifications, support, and account completion

1. Notification inbox and preferences.
2. Push token registration only if provider infrastructure exists.
3. Support tickets and public conversation.
4. Profile/address/security settings.
5. Deep links.
Gate: customer and Admin see the same ticket/notification state.

## Phase 10 — Cross-role E2E and hardening

Run all workflows in document 20, fix regressions, verify permissions, performance, offline handling, and release builds.

## Phase 11 — Production readiness

- Confirm production database and migrations.
- Configure real storage, email, notification, and approved payment infrastructure.
- Confirm secrets and environment separation.
- Verify backups, monitoring, retention, and deployment.
- Do not mark an integration production-ready based only on local simulation.
