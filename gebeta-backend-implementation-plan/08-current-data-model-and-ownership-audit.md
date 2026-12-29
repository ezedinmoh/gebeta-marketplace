# 08 — Current Data Model and Ownership Audit

## Objective

Understand the existing TypeScript data model, identify duplicated state, and define authoritative ownership before relational schema design.

## Known static finding

The archive's `AppData` contains top-level collections for accounts, vendors, products, orders, payments, refunds, settlements, promotions, support tickets, notifications and activity logs. A nested `superAdmin` area contains overlapping collections and additional platform-specific records such as reviews, categories, menus, campaigns, banners, coupons, integrations, incidents and custom roles.

The dashboard repository combines/scopes collections and filters demo/non-demo records. Verify exact types and logic in source.

## Required audit

For every entity/type, record:
- Type/interface name and source path
- Fields and nullability
- Identifier strategy
- Relationships
- Creation/update/deletion flows
- Current owner/role
- Current source of truth
- Duplicate representations
- Demo/seed flags
- Customer visibility
- Sensitive fields
- Existing validation
- Required database constraints

## Ownership principles

- One authoritative record per real entity.
- Role-specific visibility comes from scoped queries and authorization, not duplicated copies.
- Business ownership and branch membership must be explicit.
- Customer-owned data must be scoped to the authenticated customer.
- Historical transactions must preserve snapshots.
- Admin moderation should preserve original user content and record moderation events.
- Payment provider state and internal order state must be distinct.
- Order state and delivery state must be distinct.
- File bytes should live in storage; relational records store metadata and storage keys.

## Key modeling decisions to resolve

1. Are `vendor`, `business`, `shop` and `seller` separate concepts or legacy names for one domain?
2. Is a branch a separately rated/reviewable target?
3. Are product variants/options inventory-bearing?
4. Can one order contain items from multiple shops, or must checkout split into shop-specific orders?
5. Are promotions funded by platform, business or shared budgets, and how is funding accounted?
6. Can a customer review more than once, edit, delete or report a review?
7. Which payment methods are currently supported and which are only legacy names?
8. What is the canonical relationship between order, delivery and rider assignment?
9. Are customer addresses shared between orders or snapshotted per order?
10. Which data collections are demo-only and must not be migrated?

Do not invent answers. Record `NEEDS_DECISION` and propose options with consequences.
