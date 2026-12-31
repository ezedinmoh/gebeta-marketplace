# Phase 4 — Payment Review & Customer Order Experience

## Execution rule
Complete each consolidated work package in order. Each work package combines related original task specifications into one integrated outcome; do not split it into the former micro-tasks. Complete backend, Flutter, Next.js customer and Admin portions together where relevant.

## Work packages
- [ ] `04-01` — Admin Payment Queue, Receipt Review, Approval, Rejection and Audit Trail
- [ ] `04-02` — Customer Payment Status, Retry, Corrected Receipt and Resubmission Journey
- [ ] `04-03` — Customer Order History, Details and Cancellation Eligibility

## Shared scope
- Backend: existing Next.js `/api/v1/*` routes and shared server-side business services.
- Customer clients: existing Next.js website and Flutter app, using the same backend.
- Admin: existing Next.js dashboard and role-protected APIs.
- Database: one shared SQLite database for this implementation.
- Tests: appropriate unit, API, database, client and cross-client tests.

## Exit gate
All work packages in this phase have implementation evidence, relevant tests pass, API/traceability/decision records are updated, and the phase report is delivered. Wait for explicit user approval before starting the next phase.
