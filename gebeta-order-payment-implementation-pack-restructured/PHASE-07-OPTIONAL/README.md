# Optional Phase 07 — SQLite to Supabase PostgreSQL Migration

<badge>Deferred — separate approval required</badge>

Do not start this phase as part of the core order/payment implementation. Begin only after Phase 06 SQLite release gate passes and the user explicitly approves the migration. Keep API and business behavior unchanged. Supabase is the target specified in the source package; do not substitute another provider.

## Single consolidated migration work package
### TASK-07-01 — PostgreSQL migration, data reconciliation, private receipt storage and production cutover

The original migration requirements are consolidated below into one coordinated migration assignment. Do not split them into independent tasks unless a real technical dependency requires a documented sub-step.

---
### Original specification: `PHASE-20/TASK-20-01-postgresql-compatibility-audit.md`

# TASK-20-01 — PostgreSQL compatibility audit

## Objective
Review Prisma schema, SQLite-specific types/queries, constraints, indexes, JSON/date/decimal behavior and transaction assumptions.

## Scope and instructions
1. Read `../README.md` and the master instructions.
2. Inspect the current working repository and trace the existing implementation before editing.
3. Identify reusable models, services, routes, components, repositories and tests.
4. Record the actual current behavior with exact file paths and symbols.
5. Implement only the verified gap described by this task.
6. Keep business rules in the shared Next.js backend services and expose/use the same API contract for Flutter and Next.js customer clients.
7. Connect relevant Admin/Seller/Delivery functionality to the same authoritative records.
8. Add or update tests and documentation.
9. Produce a task report using `../99-TEMPLATES/TASK-REPORT-TEMPLATE.md` (path relative to package root; if working from repository root, use the package's actual location).

## Likely repository areas to inspect
- Next.js API: `gebeta-nextjs/src/app/api/v1/`
- Next.js services: `gebeta-nextjs/src/services/`
- Next.js customer UI: `gebeta-nextjs/src/app/` (exclude admin-only routes when tracing customer screens)
- Admin/seller/delivery UI and services: `gebeta-nextjs/src/app/` and `gebeta-nextjs/src/services/dashboard/`
- Prisma schema and seed: `gebeta-nextjs/prisma/`
- Flutter routing: `gebeta-flutter/lib/app/router.dart`
- Flutter config/models/repository/state/storage: `gebeta-flutter/lib/core/`
- Flutter feature screens: `gebeta-flutter/lib/features/`
- Existing tests, scripts and package manifests in both roots.

These are starting points, not exhaustive file lists. Search callers and imports before changing any module.

## Required implementation checklist
- [ ] Existing behavior traced and evidence recorded.
- [ ] Existing implementation reused where appropriate; no duplicate business logic.
- [ ] Backend service/API behavior implemented or verified.
- [ ] Request/response DTO and validation are documented.
- [ ] Authentication, role and resource ownership enforced server-side.
- [ ] Database consistency, transaction and idempotency considered.
- [ ] Next.js customer consumer integrated where relevant.
- [ ] Flutter consumer integrated where relevant.
- [ ] Admin/seller/delivery consumer integrated where relevant.
- [ ] Loading, empty, validation, failure and retry states handled.
- [ ] No mock/hardcoded business data or client-authoritative status introduced.
- [ ] Existing UI/UX preserved.
- [ ] Automated tests added/updated and executed.
- [ ] Traceability matrix and decision register updated.

## Acceptance criteria
- The feature works through the real backend and shared SQLite database.
- Both customer clients consume the same business rules and API contract.
- Data survives app/browser refresh and a different client session.
- Unauthorized users cannot read or mutate the resource.
- Failure paths do not create misleading success states or inconsistent records.
- Tests prove the relevant success and failure paths.
- Exact changed files and test evidence are recorded.

## Task-specific considerations
Review Prisma schema, SQLite-specific types/queries, constraints, indexes, JSON/date/decimal behavior and transaction assumptions.

## Stop conditions
Stop and mark `BLOCKED` or `NEEDS_DECISION` if:
- The required business rule is not established by source or approved decision.
- A schema change risks existing data and no safe migration path exists.
- A provider credential/account configuration is unavailable.
- Existing working behavior conflicts with this task and the conflict has not been approved.
- The requested behavior cannot be implemented securely with current architecture.

Do not silently invent a workaround.

## Output
Create a task report and include exact test commands/results. Do not proceed to another phase based only on task completion; the phase exit gate still applies.

---
### Original specification: `PHASE-20/TASK-20-02-supabase-project-and-environment-setup.md`

# TASK-20-02 — Supabase project and environment setup

## Objective
Configure project, least-privilege credentials, server-only secrets, connection strategy and environment separation.

## Scope and instructions
1. Read `../README.md` and the master instructions.
2. Inspect the current working repository and trace the existing implementation before editing.
3. Identify reusable models, services, routes, components, repositories and tests.
4. Record the actual current behavior with exact file paths and symbols.
5. Implement only the verified gap described by this task.
6. Keep business rules in the shared Next.js backend services and expose/use the same API contract for Flutter and Next.js customer clients.
7. Connect relevant Admin/Seller/Delivery functionality to the same authoritative records.
8. Add or update tests and documentation.
9. Produce a task report using `../99-TEMPLATES/TASK-REPORT-TEMPLATE.md` (path relative to package root; if working from repository root, use the package's actual location).

## Likely repository areas to inspect
- Next.js API: `gebeta-nextjs/src/app/api/v1/`
- Next.js services: `gebeta-nextjs/src/services/`
- Next.js customer UI: `gebeta-nextjs/src/app/` (exclude admin-only routes when tracing customer screens)
- Admin/seller/delivery UI and services: `gebeta-nextjs/src/app/` and `gebeta-nextjs/src/services/dashboard/`
- Prisma schema and seed: `gebeta-nextjs/prisma/`
- Flutter routing: `gebeta-flutter/lib/app/router.dart`
- Flutter config/models/repository/state/storage: `gebeta-flutter/lib/core/`
- Flutter feature screens: `gebeta-flutter/lib/features/`
- Existing tests, scripts and package manifests in both roots.

These are starting points, not exhaustive file lists. Search callers and imports before changing any module.

## Required implementation checklist
- [ ] Existing behavior traced and evidence recorded.
- [ ] Existing implementation reused where appropriate; no duplicate business logic.
- [ ] Backend service/API behavior implemented or verified.
- [ ] Request/response DTO and validation are documented.
- [ ] Authentication, role and resource ownership enforced server-side.
- [ ] Database consistency, transaction and idempotency considered.
- [ ] Next.js customer consumer integrated where relevant.
- [ ] Flutter consumer integrated where relevant.
- [ ] Admin/seller/delivery consumer integrated where relevant.
- [ ] Loading, empty, validation, failure and retry states handled.
- [ ] No mock/hardcoded business data or client-authoritative status introduced.
- [ ] Existing UI/UX preserved.
- [ ] Automated tests added/updated and executed.
- [ ] Traceability matrix and decision register updated.

## Acceptance criteria
- The feature works through the real backend and shared SQLite database.
- Both customer clients consume the same business rules and API contract.
- Data survives app/browser refresh and a different client session.
- Unauthorized users cannot read or mutate the resource.
- Failure paths do not create misleading success states or inconsistent records.
- Tests prove the relevant success and failure paths.
- Exact changed files and test evidence are recorded.

## Task-specific considerations
Configure project, least-privilege credentials, server-only secrets, connection strategy and environment separation.

## Stop conditions
Stop and mark `BLOCKED` or `NEEDS_DECISION` if:
- The required business rule is not established by source or approved decision.
- A schema change risks existing data and no safe migration path exists.
- A provider credential/account configuration is unavailable.
- Existing working behavior conflicts with this task and the conflict has not been approved.
- The requested behavior cannot be implemented securely with current architecture.

Do not silently invent a workaround.

## Output
Create a task report and include exact test commands/results. Do not proceed to another phase based only on task completion; the phase exit gate still applies.

---
### Original specification: `PHASE-20/TASK-20-03-prisma-postgresql-migration.md`

# TASK-20-03 — Prisma PostgreSQL migration

## Objective
Update datasource/adapter configuration and generate/test migrations; preserve existing API contracts and application services.

## Scope and instructions
1. Read `../README.md` and the master instructions.
2. Inspect the current working repository and trace the existing implementation before editing.
3. Identify reusable models, services, routes, components, repositories and tests.
4. Record the actual current behavior with exact file paths and symbols.
5. Implement only the verified gap described by this task.
6. Keep business rules in the shared Next.js backend services and expose/use the same API contract for Flutter and Next.js customer clients.
7. Connect relevant Admin/Seller/Delivery functionality to the same authoritative records.
8. Add or update tests and documentation.
9. Produce a task report using `../99-TEMPLATES/TASK-REPORT-TEMPLATE.md` (path relative to package root; if working from repository root, use the package's actual location).

## Likely repository areas to inspect
- Next.js API: `gebeta-nextjs/src/app/api/v1/`
- Next.js services: `gebeta-nextjs/src/services/`
- Next.js customer UI: `gebeta-nextjs/src/app/` (exclude admin-only routes when tracing customer screens)
- Admin/seller/delivery UI and services: `gebeta-nextjs/src/app/` and `gebeta-nextjs/src/services/dashboard/`
- Prisma schema and seed: `gebeta-nextjs/prisma/`
- Flutter routing: `gebeta-flutter/lib/app/router.dart`
- Flutter config/models/repository/state/storage: `gebeta-flutter/lib/core/`
- Flutter feature screens: `gebeta-flutter/lib/features/`
- Existing tests, scripts and package manifests in both roots.

These are starting points, not exhaustive file lists. Search callers and imports before changing any module.

## Required implementation checklist
- [ ] Existing behavior traced and evidence recorded.
- [ ] Existing implementation reused where appropriate; no duplicate business logic.
- [ ] Backend service/API behavior implemented or verified.
- [ ] Request/response DTO and validation are documented.
- [ ] Authentication, role and resource ownership enforced server-side.
- [ ] Database consistency, transaction and idempotency considered.
- [ ] Next.js customer consumer integrated where relevant.
- [ ] Flutter consumer integrated where relevant.
- [ ] Admin/seller/delivery consumer integrated where relevant.
- [ ] Loading, empty, validation, failure and retry states handled.
- [ ] No mock/hardcoded business data or client-authoritative status introduced.
- [ ] Existing UI/UX preserved.
- [ ] Automated tests added/updated and executed.
- [ ] Traceability matrix and decision register updated.

## Acceptance criteria
- The feature works through the real backend and shared SQLite database.
- Both customer clients consume the same business rules and API contract.
- Data survives app/browser refresh and a different client session.
- Unauthorized users cannot read or mutate the resource.
- Failure paths do not create misleading success states or inconsistent records.
- Tests prove the relevant success and failure paths.
- Exact changed files and test evidence are recorded.

## Task-specific considerations
Update datasource/adapter configuration and generate/test migrations; preserve existing API contracts and application services.

## Stop conditions
Stop and mark `BLOCKED` or `NEEDS_DECISION` if:
- The required business rule is not established by source or approved decision.
- A schema change risks existing data and no safe migration path exists.
- A provider credential/account configuration is unavailable.
- Existing working behavior conflicts with this task and the conflict has not been approved.
- The requested behavior cannot be implemented securely with current architecture.

Do not silently invent a workaround.

## Output
Create a task report and include exact test commands/results. Do not proceed to another phase based only on task completion; the phase exit gate still applies.

---
### Original specification: `PHASE-20/TASK-20-04-data-migration-and-reconciliation.md`

# TASK-20-04 — Data migration and reconciliation

## Objective
If required, migrate selected records with stable IDs, relationships, counts, totals and foreign-key verification; exclude disposable test data.

## Scope and instructions
1. Read `../README.md` and the master instructions.
2. Inspect the current working repository and trace the existing implementation before editing.
3. Identify reusable models, services, routes, components, repositories and tests.
4. Record the actual current behavior with exact file paths and symbols.
5. Implement only the verified gap described by this task.
6. Keep business rules in the shared Next.js backend services and expose/use the same API contract for Flutter and Next.js customer clients.
7. Connect relevant Admin/Seller/Delivery functionality to the same authoritative records.
8. Add or update tests and documentation.
9. Produce a task report using `../99-TEMPLATES/TASK-REPORT-TEMPLATE.md` (path relative to package root; if working from repository root, use the package's actual location).

## Likely repository areas to inspect
- Next.js API: `gebeta-nextjs/src/app/api/v1/`
- Next.js services: `gebeta-nextjs/src/services/`
- Next.js customer UI: `gebeta-nextjs/src/app/` (exclude admin-only routes when tracing customer screens)
- Admin/seller/delivery UI and services: `gebeta-nextjs/src/app/` and `gebeta-nextjs/src/services/dashboard/`
- Prisma schema and seed: `gebeta-nextjs/prisma/`
- Flutter routing: `gebeta-flutter/lib/app/router.dart`
- Flutter config/models/repository/state/storage: `gebeta-flutter/lib/core/`
- Flutter feature screens: `gebeta-flutter/lib/features/`
- Existing tests, scripts and package manifests in both roots.

These are starting points, not exhaustive file lists. Search callers and imports before changing any module.

## Required implementation checklist
- [ ] Existing behavior traced and evidence recorded.
- [ ] Existing implementation reused where appropriate; no duplicate business logic.
- [ ] Backend service/API behavior implemented or verified.
- [ ] Request/response DTO and validation are documented.
- [ ] Authentication, role and resource ownership enforced server-side.
- [ ] Database consistency, transaction and idempotency considered.
- [ ] Next.js customer consumer integrated where relevant.
- [ ] Flutter consumer integrated where relevant.
- [ ] Admin/seller/delivery consumer integrated where relevant.
- [ ] Loading, empty, validation, failure and retry states handled.
- [ ] No mock/hardcoded business data or client-authoritative status introduced.
- [ ] Existing UI/UX preserved.
- [ ] Automated tests added/updated and executed.
- [ ] Traceability matrix and decision register updated.

## Acceptance criteria
- The feature works through the real backend and shared SQLite database.
- Both customer clients consume the same business rules and API contract.
- Data survives app/browser refresh and a different client session.
- Unauthorized users cannot read or mutate the resource.
- Failure paths do not create misleading success states or inconsistent records.
- Tests prove the relevant success and failure paths.
- Exact changed files and test evidence are recorded.

## Task-specific considerations
If required, migrate selected records with stable IDs, relationships, counts, totals and foreign-key verification; exclude disposable test data.

## Stop conditions
Stop and mark `BLOCKED` or `NEEDS_DECISION` if:
- The required business rule is not established by source or approved decision.
- A schema change risks existing data and no safe migration path exists.
- A provider credential/account configuration is unavailable.
- Existing working behavior conflicts with this task and the conflict has not been approved.
- The requested behavior cannot be implemented securely with current architecture.

Do not silently invent a workaround.

## Output
Create a task report and include exact test commands/results. Do not proceed to another phase based only on task completion; the phase exit gate still applies.

---
### Original specification: `PHASE-20/TASK-20-05-private-receipt-storage-migration.md`

# TASK-20-05 — Private receipt storage migration

## Objective
Choose Supabase Storage or retain existing Cloudinary based on access requirements; migrate metadata/files securely if needed.

## Scope and instructions
1. Read `../README.md` and the master instructions.
2. Inspect the current working repository and trace the existing implementation before editing.
3. Identify reusable models, services, routes, components, repositories and tests.
4. Record the actual current behavior with exact file paths and symbols.
5. Implement only the verified gap described by this task.
6. Keep business rules in the shared Next.js backend services and expose/use the same API contract for Flutter and Next.js customer clients.
7. Connect relevant Admin/Seller/Delivery functionality to the same authoritative records.
8. Add or update tests and documentation.
9. Produce a task report using `../99-TEMPLATES/TASK-REPORT-TEMPLATE.md` (path relative to package root; if working from repository root, use the package's actual location).

## Likely repository areas to inspect
- Next.js API: `gebeta-nextjs/src/app/api/v1/`
- Next.js services: `gebeta-nextjs/src/services/`
- Next.js customer UI: `gebeta-nextjs/src/app/` (exclude admin-only routes when tracing customer screens)
- Admin/seller/delivery UI and services: `gebeta-nextjs/src/app/` and `gebeta-nextjs/src/services/dashboard/`
- Prisma schema and seed: `gebeta-nextjs/prisma/`
- Flutter routing: `gebeta-flutter/lib/app/router.dart`
- Flutter config/models/repository/state/storage: `gebeta-flutter/lib/core/`
- Flutter feature screens: `gebeta-flutter/lib/features/`
- Existing tests, scripts and package manifests in both roots.

These are starting points, not exhaustive file lists. Search callers and imports before changing any module.

## Required implementation checklist
- [ ] Existing behavior traced and evidence recorded.
- [ ] Existing implementation reused where appropriate; no duplicate business logic.
- [ ] Backend service/API behavior implemented or verified.
- [ ] Request/response DTO and validation are documented.
- [ ] Authentication, role and resource ownership enforced server-side.
- [ ] Database consistency, transaction and idempotency considered.
- [ ] Next.js customer consumer integrated where relevant.
- [ ] Flutter consumer integrated where relevant.
- [ ] Admin/seller/delivery consumer integrated where relevant.
- [ ] Loading, empty, validation, failure and retry states handled.
- [ ] No mock/hardcoded business data or client-authoritative status introduced.
- [ ] Existing UI/UX preserved.
- [ ] Automated tests added/updated and executed.
- [ ] Traceability matrix and decision register updated.

## Acceptance criteria
- The feature works through the real backend and shared SQLite database.
- Both customer clients consume the same business rules and API contract.
- Data survives app/browser refresh and a different client session.
- Unauthorized users cannot read or mutate the resource.
- Failure paths do not create misleading success states or inconsistent records.
- Tests prove the relevant success and failure paths.
- Exact changed files and test evidence are recorded.

## Task-specific considerations
Choose Supabase Storage or retain existing Cloudinary based on access requirements; migrate metadata/files securely if needed.

## Stop conditions
Stop and mark `BLOCKED` or `NEEDS_DECISION` if:
- The required business rule is not established by source or approved decision.
- A schema change risks existing data and no safe migration path exists.
- A provider credential/account configuration is unavailable.
- Existing working behavior conflicts with this task and the conflict has not been approved.
- The requested behavior cannot be implemented securely with current architecture.

Do not silently invent a workaround.

## Output
Create a task report and include exact test commands/results. Do not proceed to another phase based only on task completion; the phase exit gate still applies.

---
### Original specification: `PHASE-20/TASK-20-06-production-deployment-and-operational-controls.md`

# TASK-20-06 — Production deployment and operational controls

## Objective
Configure backups, monitoring, retention, secrets, rate limits, restore rehearsal and deployment rollback.

## Scope and instructions
1. Read `../README.md` and the master instructions.
2. Inspect the current working repository and trace the existing implementation before editing.
3. Identify reusable models, services, routes, components, repositories and tests.
4. Record the actual current behavior with exact file paths and symbols.
5. Implement only the verified gap described by this task.
6. Keep business rules in the shared Next.js backend services and expose/use the same API contract for Flutter and Next.js customer clients.
7. Connect relevant Admin/Seller/Delivery functionality to the same authoritative records.
8. Add or update tests and documentation.
9. Produce a task report using `../99-TEMPLATES/TASK-REPORT-TEMPLATE.md` (path relative to package root; if working from repository root, use the package's actual location).

## Likely repository areas to inspect
- Next.js API: `gebeta-nextjs/src/app/api/v1/`
- Next.js services: `gebeta-nextjs/src/services/`
- Next.js customer UI: `gebeta-nextjs/src/app/` (exclude admin-only routes when tracing customer screens)
- Admin/seller/delivery UI and services: `gebeta-nextjs/src/app/` and `gebeta-nextjs/src/services/dashboard/`
- Prisma schema and seed: `gebeta-nextjs/prisma/`
- Flutter routing: `gebeta-flutter/lib/app/router.dart`
- Flutter config/models/repository/state/storage: `gebeta-flutter/lib/core/`
- Flutter feature screens: `gebeta-flutter/lib/features/`
- Existing tests, scripts and package manifests in both roots.

These are starting points, not exhaustive file lists. Search callers and imports before changing any module.

## Required implementation checklist
- [ ] Existing behavior traced and evidence recorded.
- [ ] Existing implementation reused where appropriate; no duplicate business logic.
- [ ] Backend service/API behavior implemented or verified.
- [ ] Request/response DTO and validation are documented.
- [ ] Authentication, role and resource ownership enforced server-side.
- [ ] Database consistency, transaction and idempotency considered.
- [ ] Next.js customer consumer integrated where relevant.
- [ ] Flutter consumer integrated where relevant.
- [ ] Admin/seller/delivery consumer integrated where relevant.
- [ ] Loading, empty, validation, failure and retry states handled.
- [ ] No mock/hardcoded business data or client-authoritative status introduced.
- [ ] Existing UI/UX preserved.
- [ ] Automated tests added/updated and executed.
- [ ] Traceability matrix and decision register updated.

## Acceptance criteria
- The feature works through the real backend and shared SQLite database.
- Both customer clients consume the same business rules and API contract.
- Data survives app/browser refresh and a different client session.
- Unauthorized users cannot read or mutate the resource.
- Failure paths do not create misleading success states or inconsistent records.
- Tests prove the relevant success and failure paths.
- Exact changed files and test evidence are recorded.

## Task-specific considerations
Configure backups, monitoring, retention, secrets, rate limits, restore rehearsal and deployment rollback.

## Stop conditions
Stop and mark `BLOCKED` or `NEEDS_DECISION` if:
- The required business rule is not established by source or approved decision.
- A schema change risks existing data and no safe migration path exists.
- A provider credential/account configuration is unavailable.
- Existing working behavior conflicts with this task and the conflict has not been approved.
- The requested behavior cannot be implemented securely with current architecture.

Do not silently invent a workaround.

## Output
Create a task report and include exact test commands/results. Do not proceed to another phase based only on task completion; the phase exit gate still applies.

---
### Original specification: `PHASE-20/TASK-20-07-post-migration-full-regression.md`

# TASK-20-07 — Post-migration full regression

## Objective
Repeat critical cross-client ordering/payment tests against PostgreSQL and issue final production readiness report.

## Scope and instructions
1. Read `../README.md` and the master instructions.
2. Inspect the current working repository and trace the existing implementation before editing.
3. Identify reusable models, services, routes, components, repositories and tests.
4. Record the actual current behavior with exact file paths and symbols.
5. Implement only the verified gap described by this task.
6. Keep business rules in the shared Next.js backend services and expose/use the same API contract for Flutter and Next.js customer clients.
7. Connect relevant Admin/Seller/Delivery functionality to the same authoritative records.
8. Add or update tests and documentation.
9. Produce a task report using `../99-TEMPLATES/TASK-REPORT-TEMPLATE.md` (path relative to package root; if working from repository root, use the package's actual location).

## Likely repository areas to inspect
- Next.js API: `gebeta-nextjs/src/app/api/v1/`
- Next.js services: `gebeta-nextjs/src/services/`
- Next.js customer UI: `gebeta-nextjs/src/app/` (exclude admin-only routes when tracing customer screens)
- Admin/seller/delivery UI and services: `gebeta-nextjs/src/app/` and `gebeta-nextjs/src/services/dashboard/`
- Prisma schema and seed: `gebeta-nextjs/prisma/`
- Flutter routing: `gebeta-flutter/lib/app/router.dart`
- Flutter config/models/repository/state/storage: `gebeta-flutter/lib/core/`
- Flutter feature screens: `gebeta-flutter/lib/features/`
- Existing tests, scripts and package manifests in both roots.

These are starting points, not exhaustive file lists. Search callers and imports before changing any module.

## Required implementation checklist
- [ ] Existing behavior traced and evidence recorded.
- [ ] Existing implementation reused where appropriate; no duplicate business logic.
- [ ] Backend service/API behavior implemented or verified.
- [ ] Request/response DTO and validation are documented.
- [ ] Authentication, role and resource ownership enforced server-side.
- [ ] Database consistency, transaction and idempotency considered.
- [ ] Next.js customer consumer integrated where relevant.
- [ ] Flutter consumer integrated where relevant.
- [ ] Admin/seller/delivery consumer integrated where relevant.
- [ ] Loading, empty, validation, failure and retry states handled.
- [ ] No mock/hardcoded business data or client-authoritative status introduced.
- [ ] Existing UI/UX preserved.
- [ ] Automated tests added/updated and executed.
- [ ] Traceability matrix and decision register updated.

## Acceptance criteria
- The feature works through the real backend and shared SQLite database.
- Both customer clients consume the same business rules and API contract.
- Data survives app/browser refresh and a different client session.
- Unauthorized users cannot read or mutate the resource.
- Failure paths do not create misleading success states or inconsistent records.
- Tests prove the relevant success and failure paths.
- Exact changed files and test evidence are recorded.

## Task-specific considerations
Repeat critical cross-client ordering/payment tests against PostgreSQL and issue final production readiness report.

## Stop conditions
Stop and mark `BLOCKED` or `NEEDS_DECISION` if:
- The required business rule is not established by source or approved decision.
- A schema change risks existing data and no safe migration path exists.
- A provider credential/account configuration is unavailable.
- Existing working behavior conflicts with this task and the conflict has not been approved.
- The requested behavior cannot be implemented securely with current architecture.

Do not silently invent a workaround.

## Output
Create a task report and include exact test commands/results. Do not proceed to another phase based only on task completion; the phase exit gate still applies.
