# Gebeta — Complete Flutter Customer & Shared Backend Integration Specification

## Purpose

This package defines the complete audit, architecture, feature-gap analysis, implementation sequence, and end-to-end verification plan for integrating the Gebeta Flutter customer application with the existing Next.js backend and connecting every customer-impacting Admin workflow to the customer experience.

This is a multi-document specification. Read the documents in numerical order. It is not authorization to start implementation immediately: complete the repository audit and approve the resulting evidence-based gap matrix first.

## Target system

```text
                         ONE GEBETA BACKEND
        ┌─────────────────────────────────────────────────┐
        │ Authentication / RBAC / Domain Services / API   │
        │ Pricing / Promotions / Reviews / Orders         │
        │ Payments / Delivery / Notifications / Support   │
        │ One authoritative database and audit history    │
        └─────────────────────────────────────────────────┘
               ▲               ▲                 ▲
               │               │                 │
       Customer Next.js   Customer Flutter   Admin Next.js
                                              │
                       ┌──────────────────────┼──────────────────────┐
                       │                      │                      │
                  Super Admin              Manager             Business Owner
                                              │
                                        Delivery Partner
```

All clients use the same backend, authentication identity, database records, permissions, and business rules. Flutter must never connect directly to the database or privileged server modules.

## Read order

1. `01-scope-and-non-negotiable-rules.md`
2. `02-current-system-audit.md`
3. `03-role-and-permission-model.md`
4. `04-customer-admin-feature-bridge.md`
5. `05-customer-feature-gap-specification.md`
6. `06-flutter-screen-and-workflow-inventory.md`
7. `07-shared-backend-architecture.md`
8. `08-api-contract-and-client-integration.md`
9. `09-authentication-and-session-integration.md`
10. `10-marketplace-catalog-and-businesses.md`
11. `11-reviews-ratings-and-moderation.md`
12. `12-promotions-campaigns-and-content.md`
13. `13-cart-checkout-pricing-and-orders.md`
14. `14-centralized-payments-and-finance.md`
15. `15-delivery-tracking-and-location.md`
16. `16-notifications-support-and-customer-account.md`
17. `17-data-consistency-and-cross-role-workflows.md`
18. `18-security-offline-and-resilience.md`
19. `19-phased-implementation-and-task-breakdown.md`
20. `20-testing-acceptance-and-release-gates.md`
21. `21-open-decisions-and-risk-register.md`
22. `22-coding-agent-execution-instructions.md`

## Evidence rule

The previous static Next.js audit is a baseline only. It described the archived project at that time and must not be treated as proof of the current repository state. Recent backend work may have changed authentication, API routes, services, schema, and persistence. The coding agent must inspect the actual current repositories and record exact evidence before deciding what is implemented.

## Implementation rule

Do not create a second backend for Flutter. Do not duplicate business logic in Dart. Reuse existing Next.js API endpoints and server services where they are correct. If a shared backend capability is missing, implement it once in the backend and expose it through a stable API contract for both customer clients and the Admin application.
