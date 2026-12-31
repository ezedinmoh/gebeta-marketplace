# 08 — Delivery Checklist and Handover

Use this checklist during implementation. Mark items only after the relevant code and tests exist.

## Phase 0 — Audit and baseline
- [ ] Inspect repository status and preserve user changes.
- [ ] Inspect both project folders completely for tracking-related dependencies.
- [ ] Inspect Liyu Cafe reference pages/components/services and identify provider/licensing risks.
- [ ] Verify prior Gebeta findings against current source.
- [ ] Record current scripts, package versions and baseline build/test results.

## Phase 1 — Domain and schema
- [ ] Confirm parent checkout, seller order, item, delivery assignment and rider relationships.
- [ ] Finalize status semantics and aggregation rules.
- [ ] Add only required schema fields/models.
- [ ] Add safe migration/backfill and indexes.
- [ ] Add aggregation and transition unit tests.

## Phase 2 — Shared backend
- [ ] Implement authoritative tracking snapshot.
- [ ] Extend track-by-code with safe fields.
- [ ] Implement customer ownership checks.
- [ ] Secure rider GPS ingestion against spoofed rider/order IDs.
- [ ] Secure location reads.
- [ ] Add status events and transition validation.
- [ ] Add throttling/freshness handling.
- [ ] Document API DTOs and errors.

## Phase 3 — Map/location platform
- [ ] Centralize tile provider and attribution.
- [ ] Confirm production tile provider and terms.
- [ ] Add routing adapter and fallback.
- [ ] Add geocoding adapter only where required.
- [ ] Confirm satellite provider or omit satellite layer.
- [ ] Implement rider GPS collection in the correct rider client.
- [ ] Implement location freshness and retention behaviour.

## Phase 4 — Next.js
- [ ] Upgrade tracking overview.
- [ ] Add/upgrade live map.
- [ ] Add/upgrade order detail.
- [ ] Render seller-specific progress and multiple deliveries.
- [ ] Add status visuals/media where real assets exist.
- [ ] Replace local tracking data on real-order path.
- [ ] Remove customer status mutation controls.
- [ ] Add responsive, loading, empty, stale and error states.

## Phase 5 — Flutter
- [ ] Await backend checkout placement and use backend ID.
- [ ] Add shared tracking repository methods.
- [ ] Wire track-by-code response to actual screen.
- [ ] Upgrade tracking overview and detail.
- [ ] Add OSM-compatible live map.
- [ ] Represent multiple seller orders/deliveries.
- [ ] Remove local simulated progress from real-order path.
- [ ] Implement lifecycle and permission behaviour where applicable.

## Phase 6 — Validation
- [ ] Domain tests pass.
- [ ] API authorization/security tests pass.
- [ ] GPS and provider failure tests pass.
- [ ] Next.js tests/build pass.
- [ ] Flutter tests/analyze/build pass.
- [ ] Cross-client consistency scenario passes.
- [ ] Existing payment/auth/checkout regressions checked.

## Required final handover

The AI agent must provide:
- concise summary of completed features;
- list of changed files grouped by project;
- migrations and database commands run;
- API endpoints and sample redacted response;
- map/tile/routing/geocoding provider choices and attribution;
- environment variables required (names only, no secret values);
- tests/build commands and pass/fail outcomes;
- manual configuration still required;
- known limitations;
- confirmation that no fake GPS is shown as live and both clients use the same backend tracking data.
