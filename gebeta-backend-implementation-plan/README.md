# Gebeta — Complete Backend Implementation Planning Package

## Purpose

This package is the planning and execution specification for implementing a complete end-to-end backend for the migrated Gebeta Next.js marketplace. The initial development environment must work locally and offline using SQLite. The architecture should allow a later migration to Neon PostgreSQL and production integrations.

**This is a planning package, not authorization to start implementation immediately.** The first task is a repository-specific audit. The coding agent must inspect the actual local `nextjs/` project and verify all findings before implementing code.

## Source project

The audit baseline is the uploaded `gebeta-nextjs.zip` archive. Static inspection identified:

- Next.js 15 App Router, React 19, TypeScript, Tailwind CSS 4.
- 99 `page.tsx` files: 41 general/customer-facing, 48 under `/dashboard`, and 10 under `/business` or `/rider`.
- 63 service files, including 51 under `src/services/dashboard/`.
- No `src/app/api/**/route.ts` handlers found in the archive.
- No Prisma schema/migrations or Prisma dependency found.
- Browser-side persistence through `services/app-store.ts` and `services/storage.ts`.
- No test/spec files found in the archive.

These are static archive findings, not runtime verification. The coding agent must confirm the current local repository because it may differ from the uploaded archive.

## Non-negotiable product rules

1. Preserve the existing UI, UX, routes, visual design, animations, responsive behavior, and existing workflows.
2. Do not silently change business rules. Document ambiguity and request a decision.
3. Every customer-impacting administrative feature must have a customer-facing counterpart.
4. Every customer-generated record must be available to the appropriate authorized administrative role.
5. Legitimate internal administration remains internal; do not force a customer-facing page for audit logs, staff permissions, system health, provider credentials, and similar controls.
6. Use one authoritative record per business entity. Avoid duplicated customer/Admin data stores.
7. Enforce permissions, ownership, pricing, promotions, inventory, order transitions, and payment state on the server.
8. Keep external integrations behind adapters. Local simulations must never be represented as real payment, delivery, email, or GPS confirmations.
9. Do not implement during Phase 0 audit. Obtain approval before schema or backend implementation.
10. Never claim a command, test, build, or workflow passed unless it was actually executed.

## Package contents

See `docs/backend-planning/` for the 16 planning documents and `agent-task/PHASE-0-AUDIT-TASK.md` for the first coding-agent assignment.

## Recommended execution

1. Give the agent the entire ZIP package and access to the actual local `nextjs/` directory.
2. Run Phase 0 only: inspect, trace, inventory, document.
3. Review the feature matrix, open questions, database model, API plan, and roadmap.
4. Approve or revise the architecture.
5. Implement in dependency order, one domain at a time.
6. Run cross-role end-to-end tests after each integrated domain.

## Evidence labels

Use these labels consistently:

- `VERIFIED`: traced in source and behavior/data path is understood.
- `PARTIAL`: some implementation exists but is incomplete or disconnected.
- `MISSING`: no implementation found after a reasonable source search.
- `DEMO_ONLY`: seeded/sample/mock/local-only behavior.
- `INTERNAL_ONLY`: intentionally administrative; no customer-facing counterpart required.
- `NEEDS_DECISION`: requirements or source behavior are ambiguous.

For every finding, record source paths, exported symbols or components, action handlers, data source, persistence behavior, role scope, and evidence.


## Critical architecture requirement: one backend for web and mobile

Gebeta's Next.js customer website and Flutter customer application must use the **same centralized API backend and database**. The backend must be API-first and framework-independent. Next.js and Flutter are clients; neither owns authoritative business logic or a separate copy of the data. Read:
- `docs/backend-planning/17-shared-backend-nextjs-flutter-architecture.md`
- `docs/backend-planning/18-flutter-client-integration-plan.md`

This requirement applies to every planning and implementation phase. The Phase 0 audit must inspect the Flutter project if it is accessible. If it is not accessible, record that limitation and do not invent Flutter findings.
