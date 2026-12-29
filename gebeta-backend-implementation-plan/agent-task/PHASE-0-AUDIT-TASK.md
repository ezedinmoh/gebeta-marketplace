# Coding Agent Assignment — Phase 0: Full Gebeta Backend Readiness Audit

## Context

You are working on the migrated Gebeta Next.js project. The long-term goal is a complete end-to-end backend with SQLite for local/offline development, followed by a possible Neon PostgreSQL production migration.

Read the complete planning package before starting. The uploaded `gebeta-nextjs.zip` was statically inspected, but you must inspect the actual local `nextjs/` repository because it may differ.

## Your task

Perform **Phase 0 only**: a complete evidence-based audit of the existing application and a unified customer/Admin integration plan.

Do not implement backend code in this task.

## Absolute constraints

1. Do not modify existing application source code.
2. Do not change UI, UX, styles, animations, responsive behavior, navigation or workflows.
3. Do not install packages or create a database.
4. Do not create Prisma schema, migrations, API routes, Server Actions or authentication implementation.
5. Do not remove or rename any feature.
6. Do not assume a route or component name proves a feature is functional.
7. Trace every relevant action from UI through service and persistence.
8. For each Admin feature, determine whether it impacts customers. If yes, identify its customer counterpart and whether it is missing or incomplete.
9. Keep legitimate internal Admin features internal.
10. Do not invent business rules. Record ambiguity as `NEEDS_DECISION`.
11. Cite exact file paths and symbols for every significant finding.
12. Do not claim tests/builds passed unless you ran them and recorded the actual result.

## Required output

Create all 16 documents listed in `docs/backend-planning/` in the planning package. Use the package documents as the required structure and scope.

Also create:
- `docs/backend-planning/EXECUTIVE-SUMMARY.md`
- `docs/backend-planning/TRACEABILITY-INDEX.md`

The traceability index must connect route → component/action → service → data source → role/permission → customer effect → proposed backend domain/API → tests.

## Required evidence statuses

Use exactly:
- `VERIFIED`
- `PARTIAL`
- `MISSING`
- `DEMO_ONLY`
- `INTERNAL_ONLY`
- `NEEDS_DECISION`

For every status include a short reason and source references.

## Required workflow tracing

At minimum trace:
- Registration/login/verification/recovery
- Business application/approval/publication
- Product creation, publication, price and inventory
- Product and shop review
- Promotion request/approval/publication/redemption
- Cart and checkout
- Order processing and cancellation
- Payment and manual receipt verification
- Refund workflow
- Delivery assignment/self-assignment and tracking
- Support ticket and response
- Notification/announcement
- Role and permission management

## Required end-of-task report

Provide:
1. Repository baseline and exact commit/branch.
2. Files inspected and route/service counts.
3. Confirmed current architecture.
4. Highest-risk gaps.
5. Complete customer/Admin integration matrix.
6. Missing customer features.
7. Legitimate Admin-only features.
8. Data ownership conflicts.
9. Proposed database domains and unresolved decisions.
10. Dependency-ordered implementation roadmap.
11. Commands executed and their actual results.
12. Explicit items not tested or blocked.

Stop after delivering the audit. Wait for user approval before Phase 1 architecture/schema implementation.


## Additional mandatory scope: shared Next.js + Flutter backend

The backend must serve both the Next.js customer website and the Gebeta Flutter customer application through one centralized, versioned API and one authoritative database. Read planning documents 17 and 18 before auditing.

During Phase 0:
- Inspect the Flutter project if it is present and accessible in the current workspace/repository.
- If it is not present or accessible, explicitly record this as a limitation; do not fabricate findings or silently assume its architecture.
- Audit whether the existing Next.js implementation is coupled to browser storage, cookies, server actions, or Next.js-only services in ways that prevent Flutter from using the same backend.
- Identify shared domain/application services, API boundary requirements, auth/token requirements, upload needs, push/realtime/location needs, and cross-client data consistency requirements.
- Map customer capabilities to both clients and proposed shared API contracts.
- Keep the existing rule: audit and document only. Do not implement APIs, database changes, Flutter changes, or UI changes during Phase 0.


## Shared Next.js + Flutter Audit Extension (Review Correction)

In addition to the 16 core planning documents, Phase 0 MUST include:
- `17-shared-backend-nextjs-flutter-architecture.md`
- `18-flutter-client-integration-plan.md`
- Inspection of `gebeta-flutter/` (present in this workspace), covering state management, `shared_preferences` vs secure token storage, API client readiness, customer flow mapping, uploads, push notifications, and offline behavior.
