# GEBETA DEVELOPMENT INTEGRITY RULES

## Source Code Is the Source of Truth

Never treat implementation documentation, task checklists, previous AI reports, or the existence of service functions as proof that a feature is complete.

## Integration Before Completion

A feature must be connected to its actual UI, API, business logic, database, and state management.

## Testing Before Reporting

Run relevant tests and record real results. Never fabricate test evidence.

## No Fake Completion

Never mark a task completed because:
- A file was created.
- A function was added.
- A typecheck passed.
- A mock test passed.
- A documentation page was updated.

## Preserve Architecture

Gebeta uses one shared backend, Neon PostgreSQL, one parent customer checkout, multiple seller-specific child orders, and one centralized payment per checkout.

## Report Honestly

Use IMPLEMENTED_AND_VERIFIED, IMPLEMENTED_NOT_VERIFIED, PARTIALLY_IMPLEMENTED, DOCUMENTED_ONLY, NOT_IMPLEMENTED, BLOCKED, and REGRESSION accurately.

When something cannot be tested, explicitly say so.

**The actual working application is the acceptance criterion, not the AI agent's completion report.**