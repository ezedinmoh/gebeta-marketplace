# 01 — Project Architecture Audit

## Objective

Establish the verified technical baseline of the migrated Next.js project before adding backend code.

## Static archive baseline

The uploaded `gebeta-nextjs.zip` was inspected statically and showed:

| Area | Archive finding |
|---|---|
| Framework | Next.js 15 App Router |
| UI runtime | React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS 4 |
| Routes | 99 `page.tsx` files |
| General/customer routes | 41 |
| `/dashboard` routes | 48 |
| `/business` and `/rider` routes | 10 |
| Services | 63 files |
| Dashboard services | 51 files |
| API route handlers | None found under `src/app/api/**/route.ts` |
| Server Actions | No `"use server"` directives found |
| ORM/schema | No Prisma schema or migrations found |
| Tests | No test/spec files found |
| Persistence | Browser storage plus in-memory fallback |

These findings must be rechecked against the actual local repository and current branch.

## Required audit activities

### A. Repository baseline
- Record repository path, branch, commit hash, working tree status, package manager, Node version and package scripts.
- Inspect `package.json`, lockfile, `next.config.*`, `tsconfig.json`, Tailwind configuration, middleware/proxy files, environment variable usage and build configuration.
- Identify all dependencies and classify runtime, development, obsolete, duplicated and external-provider dependencies.
- Execute baseline lint/typecheck/build commands only if available and safe; record exact command, exit code and output summary.
- Do not modify files during the audit.

### B. Application architecture
- Identify App Router layouts, route groups, loading/error boundaries, route handlers, middleware, providers and client/server component boundaries.
- Identify shared UI, feature modules, hooks, context providers, state stores and service modules.
- Trace navigation and role guards.
- Identify all client components and explain which browser APIs they require.
- Identify any code that imports server-only capabilities into client bundles.

### C. Existing domain architecture
Trace current implementations for:
- Auth and accounts
- Customer profile and addresses
- Businesses and branches
- Catalog, products, categories and options
- Inventory and availability
- Cart and checkout
- Orders and order status
- Reviews and moderation
- Promotions, coupons, campaigns and banners
- Payments, receipts and refunds
- Finance, commissions, settlements and payouts
- Delivery, riders, assignment and location
- Notifications, broadcasts and support
- RBAC, teams, settings, reports and audit activity

### D. Required evidence
Every important finding must include:
- File path
- Exported function, component, type or relevant symbol
- Caller or page where it is used
- Current data source
- Current persistence behavior
- Actor/role allowed to invoke it
- Customer-visible effect
- Evidence status

## Output

Record:
- Verified architecture diagram
- Route/layout and provider map
- Existing domain-service map
- Client/server boundary risks
- Dependency and package-manager baseline
- Runtime verification status and blockers
- High-risk architecture issues

## Constraints

Do not redesign or refactor the existing frontend. Do not implement backend code, install packages, create a database, or change UI behavior during this audit.
