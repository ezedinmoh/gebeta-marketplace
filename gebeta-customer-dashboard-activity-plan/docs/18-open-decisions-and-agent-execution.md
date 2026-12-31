# 18 — Open Decisions and Agent Execution

## Decisions

1. Does “Your Rating” mean average rating submitted by the customer, order satisfaction score, or review count? The current code averages `checkout.rating`; confirm intended semantics.
2. Does total spent include delivery fee and Gebeta service fee?
3. Should refunds reduce total spent immediately on approval or only when completed?
4. How are partial refunds represented in transaction history and spending totals?
5. Is the “Payment Methods” metric intentionally the number of distinct paid methods, or should it be removed/relabelled?
6. Which payment methods are operational? Direct Bank Transfer has a receipt flow; Chapa remains unintegrated per prior decisions. Verify other method names.
7. Is a customer address book required, or only checkout address snapshots?
8. Is feedback a separate entity or a support ticket category?
9. Are favorites/followed shops/coupon claims intended to sync across devices?
10. What data-retention policy governs account deletion and transaction history?
11. Which notification channels are actually configured?

## Coding-agent instructions

- Use the current public repository source, not assumptions.
- Phase 0 audit only before implementation.
- Preserve UI and navigation.
- Reuse existing auth and order/payment implementation plans.
- Reuse existing API routes/services where correct.
- Do not create a second backend or duplicate payment/order business logic.
- Do not add Chapa.
- Do not invent wallet or stored payment instruments.
- Do not silently show sample data for authenticated customers.
- Treat empty data and API failure differently.
- Mark unresolved policies `NEEDS_DECISION`.
- Do not claim a feature is integrated until the actual screen uses the API and cross-client persistence is verified.

## Phase 0 report must include

- Exact branch/commit for root, Next.js and Flutter.
- All customer routes/screens and source files.
- Dashboard/profile component-to-service mapping.
- Flutter widget-to-state-to-repository mapping.
- API route/method and service mapping.
- Database models and customer ownership checks.
- LocalStorage/demo/placeholder usage by feature.
- Status classification and evidence for each feature.
- Existing functionality to preserve.
- Minimal required backend changes.
- Separate Next.js and Flutter task lists.
- Open decisions and dependencies.

## Final implementation report

For each feature provide status, files changed, endpoint reused/added, backend service/model, ownership checks, Next.js wiring, Flutter wiring, tests run and actual output, and any remaining limitation.
