# Gebeta — Customer Dashboard, Activity & Account Integration

**Source-grounded specification** based on the public repository `ezedinmoh/gebeta-marketplace` (default branch `main`) and the source files inspected for the customer web and Flutter applications.

Repository:
- Root: https://github.com/ezedinmoh/gebeta-marketplace
- Next.js customer app: https://github.com/ezedinmoh/gebeta-marketplace/tree/main/gebeta-nextjs
- Flutter customer app: https://github.com/ezedinmoh/gebeta-marketplace/tree/main/gebeta-flutter

This package is not a generic dashboard idea. It starts from the pages, components, state providers, services, models, and API bindings that already exist in the repository. It defines what to preserve, what is currently mock/local, what is partially connected, what is missing, and how to complete the integration without duplicating the existing Auth and Order/Payment plans.

## Read order

1. `01-source-audit-and-evidence.md`
2. `02-customer-route-and-screen-inventory.md`
3. `03-current-integration-status-matrix.md`
4. `04-dashboard-overview-and-analytics.md`
5. `05-spending-and-financial-activity.md`
6. `06-orders-and-operation-status.md`
7. `07-profile-and-account-management.md`
8. `08-notifications-support-and-feedback.md`
9. `09-customer-engagement-features.md`
10. `10-address-and-delivery-information.md`
11. `11-backend-data-contracts-and-read-models.md`
12. `12-nextjs-customer-integration.md`
13. `13-flutter-customer-integration.md`
14. `14-cross-role-and-cross-client-consistency.md`
15. `15-security-and-data-integrity.md`
16. `16-phased-implementation-breakdown.md`
17. `17-test-and-acceptance-plan.md`
18. `18-open-decisions-and-agent-execution.md`

## Important source-audit conclusion

The repository already contains meaningful backend APIs and client API wrappers, but the customer dashboard/profile experience is not yet a complete real-data implementation. The strongest gap is the dashboard/profile summary and Flutter customer data layer: Flutter has API methods for some domains, but its profile/order state still reads synchronous local repository data; profile mutations remain local. The Next.js customer profile reads some API-backed account/order data but still contains placeholder fallbacks and client-computed financial summaries/placeholder transactions.

The audit deliberately distinguishes:
- API endpoint exists.
- API wrapper exists.
- UI/service actually calls it.
- response is persisted and authoritative.
- fallback can silently replace real empty/error results with demo data.

Those are separate levels of completion.
