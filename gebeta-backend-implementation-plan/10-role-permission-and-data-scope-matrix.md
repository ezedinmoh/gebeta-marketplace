# 10 — Role, Permission and Data Scope Matrix

## Objective

Define server-enforced authorization for every read and mutation.

## Known role identifiers

The archive's role union includes `customer`, `seller`, `delivery`, `super_admin`, and `manager`. Confirm current role names and labels.

## Required matrix

For every domain operation, record:

| Operation | Customer | Business Owner | Manager | Delivery Partner | Superadmin |
|---|---|---|---|---|---|
| Read public published shop | Allowed | Allowed | Allowed | Allowed | Allowed |
| Manage own shop | No | Scoped | Explicit permission | No | Platform scope |
| Manage own products | No | Scoped | Explicit permission | No | Platform scope |
| View own orders | Own only | Own business | Assigned scope | Assigned delivery | Platform scope |
| Update order | Customer-allowed transitions | Business transitions | Explicit permission | Delivery transitions only | Explicit platform authority |
| Submit review | Eligible customer | No self-review | No self-review | No self-review | No ordinary customer review |
| Moderate review | No | Own business scope if policy allows | Explicit permission | No | Platform scope |
| Create promotion | No | Own business scope/request | Explicit permission | No | Platform scope |
| Apply coupon | Eligible customer | No | No | No | No |
| Access payment records | Own only | Scoped business records | Explicit permission | Minimum required | Platform scope |
| Update delivery | No | Only permitted business handoff action | Explicit permission | Assigned/eligible delivery | Platform scope |
| Read live delivery location | Relevant active order | Relevant business scope if justified | Explicit permission | Own active delivery | Explicit operational scope |

This is a starting policy matrix only. Derive exact permissions from source guards, action functions, business rules and explicit product decisions.

## Mandatory authorization principles

1. Derive actor identity from a trusted server session.
2. Never trust a client-provided role, user ID or business ID as authorization.
3. Enforce resource ownership on the server for every query and mutation.
4. Scope Business Owners to their owned/managed businesses and branches.
5. Scope Managers to explicit permission assignments and organizational scope.
6. Scope Delivery Partners to eligible/assigned delivery records and minimum necessary customer data.
7. Scope Customers to their own account, cart, orders, payments, addresses, reviews and support tickets.
8. Audit privileged actions.
9. Prevent insecure direct object references.
10. Return safe errors without leaking private records.

## Sensitive actions requiring explicit audit

- Role/permission changes
- Account suspension/reactivation
- Business approval/suspension
- Product publication changes
- Review moderation
- Promotion approval/disablement
- Payment verification/rejection
- Refund execution
- Commission/settlement/payout changes
- Delivery reassignment
- Sensitive system configuration

## Acceptance tests

For every endpoint, test allowed actor, wrong role, wrong business, wrong branch, wrong customer, unassigned delivery, suspended actor, expired session and manipulated resource ID.
