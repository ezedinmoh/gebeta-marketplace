# AI Agent Kickoff — Gebeta Shared Backend Planning

Read `README.md` and all documents under `docs/backend-planning/` before starting. Then execute `agent-task/PHASE-0-AUDIT-TASK.md` exactly.

**Critical architecture:** one centralized, API-first backend and one authoritative database must serve both the Next.js customer website and the Flutter customer app. Both clients use the same authentication, permissions, domain services, business rules, and documented versioned JSON API. Do not build separate backends or duplicate business logic.

Audit the actual codebase, not just this plan. Inspect the Flutter project if it is accessible; otherwise document that limitation without inventing findings. Preserve the existing product UI/UX and behavior. Phase 0 is audit-only: do not modify source code, install packages, create schemas, or implement endpoints.

Complete all Phase 0 deliverables, cite concrete file paths and evidence, list gaps and `NEEDS_DECISION` items, then stop and wait for approval before Phase 1.
