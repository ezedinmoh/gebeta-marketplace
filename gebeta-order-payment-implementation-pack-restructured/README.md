# Gebeta — Restructured Order & Payment Implementation Pack

## Purpose
This is a compact, execution-oriented replacement for the original 21-phase / 124-task package. It preserves the original requirements but combines related tasks into **7 core phases and 20 integrated work packages**. Each work package is one coherent assignment with a clear outcome; the coding agent should not split it back into the original 124 assignments.

## Target architecture
- Flutter customer app and Next.js customer website use the same versioned Next.js backend API.
- Next.js backend is the only business-logic and database access layer.
- Next.js Admin Dashboard uses the same authoritative records and permission model.
- SQLite is the single shared development/test database for the current implementation.
- Flutter and browser clients never connect directly to SQLite.

## Execution order
1. Read `00-START-HERE/MASTER-AGENT-INSTRUCTIONS.md` and the architecture/data-flow documents.
2. Execute **Phase 00 only** as an audit. Do not modify source code in this phase.
3. Present the audit, gaps, risks and unresolved business decisions. Wait for user approval.
4. Execute one consolidated work package at a time, in phase order. Within a package, integrate backend, web, Flutter and admin changes that belong to the same journey.
5. At each phase gate, run the relevant tests and provide one concise phase report. Wait for approval before proceeding.
6. Stop after Phase 06 and the SQLite release gate. Phase 07 is optional and only for a separately approved future database migration.

## Core phases
| Phase | Scope | Work packages |
|---|---|---:|
| 00 | Repository audit and baseline | 1 |
| 01 | Architecture, backend foundation and access control | 3 |
| 02 | Catalog, cart, checkout and delivery details | 4 |
| 03 | Order creation and payment submission | 4 |
| 04 | Payment review and customer order experience | 3 |
| 05 | Seller fulfilment, delivery and notifications | 3 |
| 06 | Exceptions, end-to-end verification and SQLite release | 2 |
| **Total** | **Core SQLite implementation** | **20** |

## Deferred migration
`PHASE-07-OPTIONAL/` consolidates the original SQLite-to-Supabase PostgreSQL migration work. It is not part of the current implementation, must not be started automatically, and requires a separate explicit approval after Phase 06 passes.

## Non-negotiable rules
- Preserve existing UI/UX, branding, navigation and working features. No redesign or unrelated refactor.
- Reinspect the current repository before changes; the source archive is not proof of current state.
- Reuse existing implementation where it is correct. Implement verified gaps only.
- One authoritative backend and one shared SQLite database. Never create separate databases for Flutter and web.
- Backend calculates and validates price, stock, fees, totals, order/payment states and permissions.
- A receipt submission is pending review, not a successful payment.
- Never fake payment success, OTP, provider callbacks, receipt uploads, notifications or test results.
- Do not invent business rules. Record unresolved decisions as `NEEDS_DECISION` and ask the user before implementation.
- Keep secrets server-side and out of source control, client bundles, logs and reports.
- No Supabase/PostgreSQL migration during the core SQLite work.

## Evidence standard
Use `VERIFIED`, `PARTIAL`, `MISSING`, `DEMO_ONLY`, `INTERNAL_ONLY`, and `NEEDS_DECISION`. Every material finding must identify the file/symbol/route, role, data source, evidence/test and impact.
