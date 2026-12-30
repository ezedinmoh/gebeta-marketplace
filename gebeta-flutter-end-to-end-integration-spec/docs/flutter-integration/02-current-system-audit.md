# 02 — Current System Audit

## 1. Audit repositories before coding

Inspect the actual current working tree. Known historical location:
- Next.js project: `/home/ezedinmoh/Projects/gebeta-marketplace/gebeta-nextjs`
- Flutter re-engineering repository was previously seen under `~/Projects/A/gebeta-mobile-reengineering/`, with a `flutter-app/` directory. Verify the real current path; do not assume it.

Inspect Git status, branches, package manifests, lockfiles, environment templates, build scripts, source structure, generated code, and existing tests. Do not modify files during the initial audit.

## 2. Next.js customer-side audit

Inventory every customer route and workflow, including but not limited to:
- Home, welcome, shops, shop detail, menu, product detail/customization.
- Search, category browsing, filtering, sorting, favorites/following if present.
- Cart, bag, checkout, order confirmation.
- Orders, order detail, live tracking.
- Registration, email verification, login, logout, password recovery/reset.
- Profile, addresses, spending, transactions, feedback, support.
- Notification and privacy preferences.
- Delivery/serviceability and seller onboarding entry points.

For every workflow trace:
`route/page -> component -> hook/state -> service/repository -> API client -> endpoint -> server service -> repository/DB -> response -> UI state`.

Record:
- Exact files and exported functions.
- Endpoint and HTTP method.
- Request/response shape.
- Authentication requirement.
- Server-side validation and authorization.
- Persistence source.
- Loading, empty, error, retry, and stale-data behavior.
- Any localStorage/sessionStorage/demo fallback.
- Tests actually executed.

## 3. Next.js backend audit

Inspect:
- Route Handlers and Server Actions.
- Auth/session implementation.
- API client and shared response/error handling.
- Prisma schema, migrations, DB adapter, repositories.
- Domain services and transaction boundaries.
- RBAC and ownership policies.
- Validation schemas.
- Upload/storage adapters.
- Email, payment, notification, location, and real-time adapters.
- Tests, seed scripts, and environment validation.

Recent reports indicate auth endpoints and tests were implemented, but verify the current source and execute tests. Do not assume all listed endpoints exist or that SMTP has been verified in a real delivery environment.

## 4. Admin-role audit

Inspect all Admin route groups, navigation, role guards, pages, components, services, action handlers, and data scopes for:
- Super Admin.
- Manager.
- Business Owner.
- Delivery Partner.

Build an action inventory, not just a page inventory. For each button/menu/form/action record:
- Actor role and permission.
- Entity and fields affected.
- State transition.
- Validation.
- Customer-visible consequence.
- Whether a customer-side action/read surface exists.
- Whether the operation must remain internal.

## 5. Flutter audit

Inspect actual Flutter code:
- `pubspec.yaml` and lockfile.
- App entry, routing, theme, design tokens, assets, fonts.
- Screen/widget inventory.
- State management and dependency injection.
- Existing models/repositories/services.
- Mock fixtures and local persistence.
- API client/network stack.
- Secure storage.
- Error/loading/offline handling.
- Android manifest, permissions, deep links, build flavors, app config.
- Tests and current build/analyzer output.

Preserve the existing app. Do not replace the current state-management or routing architecture without a proven need.

## 6. Required audit outputs

Create:
- `audit/nextjs-customer-feature-evidence.md`
- `audit/nextjs-backend-endpoint-inventory.md`
- `audit/admin-role-action-inventory.md`
- `audit/flutter-current-feature-inventory.md`
- `audit/customer-admin-gap-matrix.csv` or `.md`
- `audit/mock-and-local-storage-inventory.md`
- `audit/current-auth-and-session-verification.md`
- `audit/implementation-readiness-report.md`

No implementation begins until the audit identifies reusable APIs, missing backend capabilities, missing customer features, and unresolved policy decisions.
