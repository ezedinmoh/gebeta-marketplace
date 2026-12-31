# 14 — Master Coding-Agent Prompt

Work in `ezedinmoh/gebeta-marketplace`. Read this plan and inspect current repository HEAD. Start with Phase 0 audit only. Do not modify source, schema, migrations, dependencies, UI or configuration before user approval.

Trace every role action from UI through handler, API, domain service, authorization, database write and downstream read surfaces. Distinguish real persistence from local/demo/mock/fixture state. Reuse correct services and APIs. Preserve UI/UX. Do not invent business rules. Mark unresolved policy `NEEDS_DECISION`.

Phase 0 report must include route inventory, action trace matrix, API-to-Prisma mapping, schema relations, permission matrix, Admin-to-customer and customer-to-Admin matrices, Next.js/Flutter parity, demo/local state inventory, security gaps, decisions, file-by-file implementation list and reproducible tests.

After approval, implement only one manageable work package at a time. Inspect files before editing, make minimal changes, add tests, run lint/typecheck/unit/API/E2E checks, report exact changed files and remaining gaps, then stop at the phase gate.

Forbidden: replacing one local store with another and calling it backend integration; shadow copies of domain entities; trusting client role/ownership; exposing internal notes; implementing Chapa or unapproved payment providers; silently changing commission, inventory, branch, review or promotion policy; redesigning UI.
