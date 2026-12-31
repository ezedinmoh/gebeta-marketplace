# Phase 5 — Seller Fulfilment, Delivery & Notifications

## Execution rule
Complete each consolidated work package in order. Each work package combines related original task specifications into one integrated outcome; do not split it into the former micro-tasks. Complete backend, Flutter, Next.js customer and Admin portions together where relevant.

## Work packages
- [ ] `05-01` — Seller Order Access, Processing, Fulfilment and Parent Aggregate Status
- [ ] `05-02` — Delivery Assignment, Pickup, Transit, Tracking and Completion
- [ ] `05-03` — Order and Payment Notifications Across Flutter and Next.js

## Shared scope
- Backend: existing Next.js `/api/v1/*` routes and shared server-side business services.
- Customer clients: existing Next.js website and Flutter app, using the same backend.
- Admin: existing Next.js dashboard and role-protected APIs.
- Database: one shared SQLite database for this implementation.
- Tests: appropriate unit, API, database, client and cross-client tests.

## Exit gate
All work packages in this phase have implementation evidence, relevant tests pass, API/traceability/decision records are updated, and the phase report is delivered. Wait for explicit user approval before starting the next phase.
