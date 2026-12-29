# 02 — Route and Page Inventory

## Objective

Create a complete route-level inventory from the actual migrated repository and identify each page's real capabilities and backend dependencies.

## Static route baseline

The uploaded archive contained 99 `page.tsx` files:
- 41 general/customer-facing routes.
- 48 routes under `/dashboard`.
- 10 routes under `/business` and `/rider`.

The route examples below are discovery starting points, not a substitute for a full recursive route inventory.

### Customer/public route examples
- `/`, `/welcome`
- `/shops`, `/shop/[id]`
- `/menu`, `/product/[id]`, `/product/[id]/customize`
- `/cart`, `/bag`, `/checkout`, `/order-placed/[id]`
- `/orders`, `/orders/[id]`, `/orders/[id]/live`, `/track`
- `/account`, `/create-account`, `/account-created`
- `/login`, `/forgot-password`, `/reset-password`, `/verify-email`, `/auth/callback`
- `/profile`, `/profile/orders`, `/profile/spending`, `/profile/transactions`
- `/profile/feedback`, `/profile/support`
- `/profile/manage` and profile subpages
- `/delivery`, `/sell`, `/seller`, `/privacy`, `/terms`

### Administrative route areas
The `/dashboard` route family includes overview/activity, businesses, business applications, customers, products, categories, orders, deliveries, riders, finance, commissions, earnings, payments, receipts, refunds, settlements, payouts, promotions, campaigns, banners, reviews, reports, roles, team, notifications, support tickets, settings, integrations, system health and history.

Business-owner routes include business dashboard, finance, orders, products, promotions and reports. Rider routes include dashboard, deliveries and settings.

## Required inventory columns

For every route, record:

| Field | Description |
|---|---|
| Route | Exact URL pattern |
| Page file | Exact source path |
| Layout | Layout/provider chain |
| Actor | Public, customer, Superadmin, Manager, Business Owner, Delivery Partner |
| Page purpose | Actual user-facing purpose |
| Components | Main components and dialogs |
| Read operations | Data queried/displayed |
| Write operations | Mutations/actions |
| Service calls | Exact functions invoked |
| Persistence | Browser state, static data, mock, server, unknown |
| Permissions | Actual guard and resource scope |
| Customer impact | What customer-facing behavior changes |
| Status | Evidence label |
| Gaps | Missing API/data/workflow counterpart |

## Route tracing procedure

1. Enumerate every `page.tsx`, `layout.tsx`, route handler and route-level loading/error file.
2. Read each page and trace its child components.
3. Trace every button, form submit, menu action and mutation callback.
4. Follow each call into services, repositories, stores and data types.
5. Identify route parameters and authorization checks.
6. Identify dead links, placeholder routes, demo pages and unimplemented actions.
7. Record cross-role routes that operate on the same business entity.

## Acceptance

No route may be omitted because it appears unimportant, duplicated or internal. Every route must be classified as customer-facing, role-specific, public/legal, internal-only, obsolete (with evidence), or needs decision.
