# 09 — Business Workflows and State Machines

## Objective

Document exact workflows and legal state transitions across customer and administrative roles.

## Workflow specification template

For every workflow, record:
- Triggering actor
- Preconditions
- Input validation
- Authoritative service
- Database transaction
- State before and after
- Allowed next states
- Side effects/events
- Notifications
- Audit record
- Failure/rollback behavior
- Customer-visible result
- Admin-visible result
- Idempotency/concurrency requirements

## Required workflows

### A. Business application and publication
Customer/business applicant submits application → Superadmin reviews → approval/rejection → Business Owner configures business/branches/catalog → customer discovery reflects publication/eligibility.

### B. Product and inventory
Business Owner/authorized Manager creates or updates product → server validates ownership/scope → product publication and inventory update → customer listing/detail/checkout reflects current state.

### C. Product/shop review
Eligible customer submits review → server validates purchase/use eligibility and duplicate policy → review enters moderation/publication lifecycle → authorized Admin moderates → public rating/list and business dashboard update.

### D. Promotion request and redemption
Business Owner requests or creates promotion according to permissions → Superadmin approval if required → publication and customer discovery → customer applies promotion → server revalidates at checkout → usage recorded atomically with order.

### E. Checkout and order
Customer submits checkout → server reloads current prices/stock/delivery/promotion eligibility → validates address/payment method → idempotency check → transaction creates order, items, price snapshots and payment intent/record → business queue receives order.

### F. Order processing
Business/Manager confirms and prepares → customer timeline updated → ready state makes eligible delivery available → cancellation/exception rules enforced.

### G. Payment
Customer initiates provider payment or submits manual receipt → provider/server verification or authorized manual review → payment record updated → order payment state reflects verified result → customer and Admin see consistent status.

### H. Delivery
Eligible delivery appears → partner self-assigns or receives assignment → assignment concurrency checked → pickup and transit updates → customer sees status and permitted location → delivered/failed/cancelled result recorded.

### I. Refund
Customer/admin initiates eligible refund → authorization and policy validation → refund record and provider/manual operation → status events → customer receives result and finance ledger is consistent.

### J. Support
Customer opens ticket → scoped Admin/Manager queue → staff response → customer sees thread → close/reopen rules and audit history.

## State-machine requirements

At minimum, separately define:
- Business application and business publication status
- Product publication and availability
- Promotion approval/publication/active/expired states
- Review submission/moderation/public visibility
- Order lifecycle
- Payment lifecycle
- Refund lifecycle
- Delivery lifecycle
- Support ticket lifecycle
- Account status

Do not assume the state names in the current TypeScript union are complete or correct. Reconcile actual code paths and business requirements first.

## Concurrency and idempotency

Explicitly address:
- Duplicate checkout submissions
- Concurrent stock decrement
- Duplicate coupon redemption
- Simultaneous rider self-assignment
- Duplicate payment webhooks
- Repeated admin status changes
- Multiple review submissions
- Refund retry behavior

Use transactions, unique constraints, idempotency keys and state-transition checks where appropriate.
