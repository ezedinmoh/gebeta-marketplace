# 12 — Security and Acceptance Tests

## Security
Authenticate protected requests; enforce server-side RBAC and ownership; prevent IDOR/mass assignment; validate all inputs; protect cookie mutations from CSRF; rate-limit sensitive actions; protect media uploads; avoid leaking PII/internal notes; maintain audit trails; test backups and restore.

## Required E2E scenarios
1. Seller applies; Admin approves; owner association persists; owner sees only own business; customers see business according to publication rules.
2. Owner creates product; Admin/owner list and both customer apps show it.
3. Price/description update propagates; old order snapshots remain unchanged.
4. Product disabled; both clients reflect it and stale cart checkout is rejected.
5. Branch create/update/disable works if branch model is approved; ownership and customer availability verified.
6. Customer submits review; Admin sees pending record; approval publishes to both clients; moderation updates public visibility and aggregates.
7. Promotion is published; customer applies; redemption is atomic; expired/paused code rejected.
8. Customer order, seller fulfillment, Admin payment action and delivery transitions are reflected across role dashboards and both customer clients.

## Acceptance
A feature is complete only when database state, Admin view, Business Owner view, Next.js customer view and Flutter view agree for their intended audiences. Mocked tests or local state edits do not prove completion.
