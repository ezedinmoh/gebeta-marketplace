# Defects and Corrections Log

| ID | Severity | Area | Finding | Root Cause | Action Taken | Retest |
| --- | --- | --- | --- | --- | --- | --- |
| D-001 | Low | Tooling cleanup | Unused `src/lib/lovable-error-reporting.ts` remained in `nextjs/src/lib/` after initial sync | Copied with `src/lib/` directory | Deleted `nextjs/src/lib/lovable-error-reporting.ts` | Verified 0 remaining `lovable` / `@tanstack/react-router` / `import.meta.env` matches in `nextjs/src/` |
| D-002 | Medium | Build config | Next.js inferred workspace root as parent `gebeta-market/` due to two `pnpm-lock.yaml` files | Parent directory also has `pnpm-lock.yaml` | Documented; optional `outputFileTracingRoot` can be set in `next.config.ts` | Non-blocking warning |
