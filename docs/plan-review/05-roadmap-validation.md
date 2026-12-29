# 05 — Roadmap Validation

## Assessment of `15-phased-implementation-roadmap.md`

The overall dependency order (Audit → Foundation/Auth → Catalog/Businesses → Cart/Checkout/Orders → Payments/Finance → Delivery → Reviews/Promotions → Support/Notifications/Hardening) is **sound**, **provided** the Next.js + Flutter addendum in nested `docs/backend-planning/15-phased-implementation-roadmap.md` is merged into the canonical roadmap.

## Required Sequencing Adjustments

1. **Include Flutter Contract Readiness in Phase 0:** Since `gebeta-flutter/` is present in the workspace, Phase 0 must inspect it (or explicitly flag its gaps) before Phase 1 API design starts.
2. **Pull OpenAPI Spec & Shared Error Envelope into Phase 1:** Do not defer API versioning (`/api/v1/`), error envelopes, and dual-transport auth (cookie + Bearer refresh) until after Next.js flows are built.
3. **Add Explicit Phase Gate Criteria:** Each phase should require:
   - Domain unit tests passing.
   - API contract tests passing (verifying both web & mobile DTOs).
   - Zero client-side business rule duplication introduced.
   - Cross-role authorization checks verified.
