# Original-to-Consolidated Task Mapping

This mapping preserves traceability from every original task file to its consolidated work package. The detailed source text is embedded in the corresponding consolidated task file.

## 00-01 — Complete Repository, Customer Journey, Backend and Database Audit
- `PHASE-00/TASK-00-01-repository-and-runtime-baseline.md`
- `PHASE-00/TASK-00-02-next-js-customer-journey-trace.md`
- `PHASE-00/TASK-00-03-flutter-customer-journey-trace.md`
- `PHASE-00/TASK-00-04-backend-admin-and-database-trace.md`
- `PHASE-00/TASK-00-05-gap-matrix-and-decision-register.md`

## 01-01 — Canonical Domain, State Machines, API Contracts and Architecture Approval
- `PHASE-01/TASK-01-01-canonical-order-payment-domain-and-state-machines.md`
- `PHASE-01/TASK-01-02-shared-api-contract-specification.md`
- `PHASE-01/TASK-01-03-authorization-and-ownership-contract.md`
- `PHASE-01/TASK-01-04-cross-client-mapping-and-architecture-decisions.md`
- `PHASE-01/TASK-01-05-architecture-approval-gate.md`

## 01-02 — Shared Backend, SQLite, Validation, Logging and Test Foundation
- `PHASE-02/TASK-02-01-prisma-and-sqlite-baseline-verification.md`
- `PHASE-02/TASK-02-02-server-only-database-and-repository-foundation.md`
- `PHASE-02/TASK-02-03-validation-dto-error-and-logging-foundation.md`
- `PHASE-02/TASK-02-04-seed-reset-backup-and-migration-workflow.md`
- `PHASE-02/TASK-02-05-backend-test-harness-and-health-checks.md`

## 01-03 — Authentication, Sessions, Roles and Authorization Integration
- `PHASE-03/TASK-03-01-authentication-api-audit-and-completion.md`
- `PHASE-03/TASK-03-02-mobile-and-web-session-lifecycle.md`
- `PHASE-03/TASK-03-03-role-and-permission-enforcement.md`
- `PHASE-03/TASK-03-04-cross-client-identity-and-session-tests.md`

## 02-01 — Catalog, Seller, Product Availability and Inventory Integration
- `PHASE-04/TASK-04-01-catalog-and-seller-api-verification.md`
- `PHASE-04/TASK-04-02-inventory-and-availability-rules.md`
- `PHASE-04/TASK-04-03-next-js-catalog-integration.md`
- `PHASE-04/TASK-04-04-flutter-catalog-integration.md`
- `PHASE-04/TASK-04-05-catalog-cross-client-regression.md`

## 02-02 — Unified Cart, Persistence and Cross-Client Synchronization
- `PHASE-05/TASK-05-01-cart-domain-and-persistence-decision.md`
- `PHASE-05/TASK-05-02-cart-apis-and-server-validation.md`
- `PHASE-05/TASK-05-03-next-js-cart-integration.md`
- `PHASE-05/TASK-05-04-flutter-cart-integration.md`
- `PHASE-05/TASK-05-05-cross-client-cart-synchronization.md`

## 02-03 — Authoritative Checkout Quote, Pricing, Fees and Stale-Quote Handling
- `PHASE-06/TASK-06-01-pricing-and-fee-rule-audit.md`
- `PHASE-06/TASK-06-02-authoritative-quote-service.md`
- `PHASE-06/TASK-06-03-quote-lifecycle-and-stale-quote-handling.md`
- `PHASE-06/TASK-06-04-next-js-checkout-summary-integration.md`
- `PHASE-06/TASK-06-05-flutter-checkout-summary-integration.md`
- `PHASE-06/TASK-06-06-pricing-parity-and-adversarial-tests.md`

## 02-04 — Customer Delivery Addresses, GPS, Location Validation and Checkout Snapshot
- `PHASE-07/TASK-07-01-delivery-data-model-and-validation.md`
- `PHASE-07/TASK-07-02-delivery-address-apis.md`
- `PHASE-07/TASK-07-03-flutter-gps-and-address-integration.md`
- `PHASE-07/TASK-07-04-next-js-location-integration.md`
- `PHASE-07/TASK-07-05-checkout-location-snapshot-and-admin-visibility.md`
- `PHASE-07/TASK-07-06-location-edge-case-tests.md`

## 03-01 — Atomic Unified Parent Order and Multi-Seller Child Order Creation
- `PHASE-08/TASK-08-01-parent-child-data-model-verification.md`
- `PHASE-08/TASK-08-02-atomic-order-creation-service.md`
- `PHASE-08/TASK-08-03-idempotency-and-concurrency-protection.md`
- `PHASE-08/TASK-08-04-customer-order-api-and-presentation-contract.md`
- `PHASE-08/TASK-08-05-next-js-unified-order-integration.md`
- `PHASE-08/TASK-08-06-flutter-unified-order-integration.md`
- `PHASE-08/TASK-08-07-admin-and-seller-order-views.md`
- `PHASE-08/TASK-08-08-multi-seller-integration-tests.md`

## 03-02 — Admin-Managed Payment Configuration and Customer Payment Selection
- `PHASE-09/TASK-09-01-payment-configuration-model-audit.md`
- `PHASE-09/TASK-09-02-payment-methods-and-instructions-api.md`
- `PHASE-09/TASK-09-03-admin-payment-configuration.md`
- `PHASE-09/TASK-09-04-next-js-payment-selection-integration.md`
- `PHASE-09/TASK-09-05-flutter-payment-selection-integration.md`
- `PHASE-09/TASK-09-06-configuration-consistency-tests.md`

## 03-03 — Direct Transfer, Secure Receipt Upload and Payment Evidence Submission
- `PHASE-10/TASK-10-01-payment-submission-lifecycle-and-schema.md`
- `PHASE-10/TASK-10-02-secure-receipt-storage-adapter.md`
- `PHASE-10/TASK-10-03-receipt-upload-api-and-security.md`
- `PHASE-10/TASK-10-04-payment-evidence-submission-api.md`
- `PHASE-10/TASK-10-05-next-js-receipt-submission-integration.md`
- `PHASE-10/TASK-10-06-flutter-receipt-submission-integration.md`
- `PHASE-10/TASK-10-07-receipt-access-and-admin-preview.md`
- `PHASE-10/TASK-10-08-receipt-submission-failure-and-replay-tests.md`

## 03-04 — Provider-Neutral Payment Boundary and Chapa-Ready Integration Contract
- `PHASE-11/TASK-11-01-provider-neutral-payment-adapter-contract.md`
- `PHASE-11/TASK-11-02-chapa-disabled-state-behavior.md`
- `PHASE-11/TASK-11-03-verified-webhook-and-callback-design.md`
- `PHASE-11/TASK-11-04-client-compatibility-and-tests.md`

## 04-01 — Admin Payment Queue, Receipt Review, Approval, Rejection and Audit Trail
- `PHASE-12/TASK-12-01-admin-payment-queue-and-detail-apis.md`
- `PHASE-12/TASK-12-02-receipt-review-authorization.md`
- `PHASE-12/TASK-12-03-atomic-approval-transition.md`
- `PHASE-12/TASK-12-04-atomic-rejection-and-reason-persistence.md`
- `PHASE-12/TASK-12-05-admin-dashboard-payment-ui-integration.md`
- `PHASE-12/TASK-12-06-concurrent-decision-and-audit-tests.md`

## 04-02 — Customer Payment Status, Retry, Corrected Receipt and Resubmission Journey
- `PHASE-13/TASK-13-01-customer-payment-order-status-apis.md`
- `PHASE-13/TASK-13-02-payment-state-mapping-and-navigation-rules.md`
- `PHASE-13/TASK-13-03-flutter-payment-result-and-status-screens.md`
- `PHASE-13/TASK-13-04-next-js-payment-result-and-status-screens.md`
- `PHASE-13/TASK-13-05-status-refresh-and-notification-handoff.md`
- `PHASE-13/TASK-13-06-corrected-receipt-and-resubmission-rules.md`
- `PHASE-13/TASK-13-07-customer-status-end-to-end-tests.md`

## 04-03 — Customer Order History, Details and Cancellation Eligibility
- `PHASE-14/TASK-14-01-order-history-detail-apis.md`
- `PHASE-14/TASK-14-02-next-js-order-history-detail-integration.md`
- `PHASE-14/TASK-14-03-flutter-order-history-detail-integration.md`
- `PHASE-14/TASK-14-04-cancellation-eligibility-and-action-contract.md`
- `PHASE-14/TASK-14-05-cross-client-order-history-tests.md`

## 05-01 — Seller Order Access, Processing, Fulfilment and Parent Aggregate Status
- `PHASE-15/TASK-15-01-seller-order-apis-and-scoping.md`
- `PHASE-15/TASK-15-02-seller-state-transition-rules.md`
- `PHASE-15/TASK-15-03-seller-dashboard-integration.md`
- `PHASE-15/TASK-15-04-parent-order-aggregate-status.md`
- `PHASE-15/TASK-15-05-customer-fulfilment-presentation.md`
- `PHASE-15/TASK-15-06-seller-workflow-security-and-concurrency-tests.md`

## 05-02 — Delivery Assignment, Pickup, Transit, Tracking and Completion
- `PHASE-16/TASK-16-01-delivery-domain-and-assignment-rules.md`
- `PHASE-16/TASK-16-02-assignment-apis-and-permissions.md`
- `PHASE-16/TASK-16-03-pickup-transit-delivery-transitions.md`
- `PHASE-16/TASK-16-04-customer-delivery-tracking-apis.md`
- `PHASE-16/TASK-16-05-flutter-and-next-js-tracking-integration.md`
- `PHASE-16/TASK-16-06-admin-delivery-dashboard-integration.md`
- `PHASE-16/TASK-16-07-delivery-lifecycle-tests.md`

## 05-03 — Order and Payment Notifications Across Flutter and Next.js
- `PHASE-17/TASK-17-01-domain-event-and-notification-mapping.md`
- `PHASE-17/TASK-17-02-notification-apis-and-persistence.md`
- `PHASE-17/TASK-17-03-flutter-notification-integration.md`
- `PHASE-17/TASK-17-04-next-js-notification-integration.md`
- `PHASE-17/TASK-17-05-push-realtime-polling-strategy.md`
- `PHASE-17/TASK-17-06-notification-consistency-tests.md`

## 06-01 — Cancellation, Refund, Retry and Financial Exception Workflows
- `PHASE-18/TASK-18-01-cancellation-and-refund-policy-audit.md`
- `PHASE-18/TASK-18-02-cancellation-apis-and-transactions.md`
- `PHASE-18/TASK-18-03-refund-domain-and-review-workflow.md`
- `PHASE-18/TASK-18-04-payment-retry-and-exception-handling.md`
- `PHASE-18/TASK-18-05-customer-and-admin-exception-ui.md`
- `PHASE-18/TASK-18-06-financial-integrity-tests.md`

## 06-02 — Complete Backend, Cross-Client, Security, Failure and Regression Verification
- `PHASE-19/TASK-19-01-backend-unit-and-integration-coverage.md`
- `PHASE-19/TASK-19-02-api-contract-and-client-compatibility-suite.md`
- `PHASE-19/TASK-19-03-cross-client-marketplace-scenarios.md`
- `PHASE-19/TASK-19-04-payment-approval-rejection-scenarios.md`
- `PHASE-19/TASK-19-05-security-and-abuse-testing.md`
- `PHASE-19/TASK-19-06-failure-resilience-and-regression-testing.md`
- `PHASE-19/TASK-19-07-release-readiness-and-evidence-report.md`

## Optional 07-01 — Database migration
- `PHASE-20/TASK-20-01-postgresql-compatibility-audit.md`
- `PHASE-20/TASK-20-02-supabase-project-and-environment-setup.md`
- `PHASE-20/TASK-20-03-prisma-postgresql-migration.md`
- `PHASE-20/TASK-20-04-data-migration-and-reconciliation.md`
- `PHASE-20/TASK-20-05-private-receipt-storage-migration.md`
- `PHASE-20/TASK-20-06-production-deployment-and-operational-controls.md`
- `PHASE-20/TASK-20-07-post-migration-full-regression.md`