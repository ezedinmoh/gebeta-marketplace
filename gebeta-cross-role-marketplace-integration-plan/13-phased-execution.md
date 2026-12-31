# 13 — Phased Execution Plan

## Phase 0 — Audit only
Route/action inventory; UI-to-DB traces; schema/permissions; cross-role matrices; local/demo inventory; decisions; tests. No source changes.

## Phase 1 — Contracts and decisions
Canonical terms; business/branch model; role matrix; product/stock policy; review eligibility/moderation; promotion lifecycle/funding; customer visibility/cache rules; API DTOs.

## Phase 2 — Shared backend foundations
Correct existing services/routes; add justified schema changes; authorization; audit; transactions/idempotency; integration tests.

## Phase 3 — Business and product lifecycle
Seller application/activation; owner association; branches if approved; product create/edit/publish/unavailable/archive; stock; customer catalog invalidation.

## Phase 4 — Reviews and moderation
Customer submit/list; Admin moderation; owner scoped review capability if approved; aggregate consistency and audit.

## Phase 5 — Promotions and growth
Platform/business promotions; approval/publication; coupon concurrency; banners/campaigns; customer eligibility.

## Phase 6 — Existing operations bridge
Orders, payments, refunds, delivery, support and notifications across roles.

## Phase 7 — Admin/Business Owner UI
Replace local/demo reads and mutations; preserve UI; server-confirmed feedback.

## Phase 8 — Next.js customer
Catalog, reviews, promotions, orders and notifications; remove production sample paths.

## Phase 9 — Flutter customer
Same APIs/DTOs; secure auth/account isolation; physical-device E2E.

## Phase 10 — Release verification
Security, concurrency, regression, backup/restore and production readiness.

Every phase requires exact files, small tasks, acceptance criteria, test commands, risks and completion report. Stop at each phase gate for review.
