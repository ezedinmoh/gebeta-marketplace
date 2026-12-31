# Start Prompt for Coding Agent

You are working on Gebeta's existing repository. Read `README.md`, `00-START-HERE/MASTER-AGENT-INSTRUCTIONS.md`, `ARCHITECTURE.md`, `END-TO-END-DATA-FLOW.md`, `API-CONTRACT-CHECKLIST.md` and `IMPLEMENTATION-STATE.md`.

Start with **Phase 00 only**. Perform a read-only audit of the actual current working tree covering the Next.js customer website, Flutter customer app, backend APIs/services, Admin Dashboard, Prisma schema/migrations, SQLite runtime, order/payment state and existing tests. Use evidence-based statuses. Identify existing functionality, missing/partial/demo-only behavior, duplicated logic, security/ownership gaps, cross-client mismatches and unresolved business decisions. Do not modify code or database during this phase.

Return one consolidated audit report with: repository/runtime baseline; end-to-end journey map; current API/schema map; role/ownership map; gap and risk matrix; decisions requiring user input; recommended implementation order; exact files/symbols and test evidence. Update `IMPLEMENTATION-STATE.md`. Stop and wait for approval.

After approval, execute one consolidated task at a time in numeric order. Do not run all phases in one pass. Do not recreate the former 124-task breakdown. Preserve existing UI/UX and implement only verified gaps. Current scope ends at the SQLite release gate in Phase 06; Phase 07 is deferred and requires separate approval.
