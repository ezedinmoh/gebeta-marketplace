# 07 — Existing Services and Persistence Audit

## Objective

Trace the current service layer and identify what must be retained, adapted, replaced or retired during backend integration.

## Known service baseline

The uploaded archive includes:
- `services/app-store.ts`
- `services/storage.ts`
- `services/auth-service.ts`
- `services/marketplace-service.ts`
- `services/shopping-service.ts`
- `services/order-service.ts`
- `services/checkout-service.ts`
- `services/review-service.ts`
- `services/location-service.ts`
- 51 files under `services/dashboard/`

Dashboard modules cover business/catalog, business-owner products/orders/finance/promotions, customer management, delivery/riders, platform finance, refunds, settlements, commissions, growth/campaigns/banners, review moderation, RBAC, settings, repository and policy logic.

Verify all paths and exact function names in the current local repository.

## Audit each service

Record:
- Exported functions and types
- Callers and pages
- Domain responsibility
- Input/output types
- Validation and business rules
- Data read/write
- Error handling
- Role scope
- Side effects
- Browser API usage
- Demo/sample behavior
- Test coverage
- Migration recommendation

## Persistence findings to verify

The archive showed `app-store.ts` using seeded application data and storage helpers. `storage.ts` uses browser local/session storage with an in-memory fallback. Multiple dashboard modules update the same local app data.

The current shape contains overlapping top-level collections and nested Superadmin collections. Do not map this state object directly into a relational schema.

## Migration approach

1. Keep existing frontend service call sites stable initially where practical.
2. Introduce typed client API functions.
3. Add server-side application services and repositories.
4. Move domain rules into server-only services.
5. Replace browser persistence domain by domain.
6. Retain local UI state only for transient interaction state.
7. Remove obsolete local persistence only after all consumers have migrated and regression tests pass.

## Browser storage classification

Find every `localStorage`, `sessionStorage`, IndexedDB, cookie and in-memory singleton usage. Classify each as:
- Authentication/security-sensitive
- Durable domain data
- User preference
- Temporary UI state
- Cache
- Demo/test fixture

Only appropriate non-authoritative preferences and transient UI state should remain client-side.

## Required result

Produce a dependency graph of current service imports and an explicit migration table showing `KEEP`, `ADAPT`, `REPLACE`, `REMOVE_AFTER_MIGRATION`, or `NEEDS_DECISION`.
