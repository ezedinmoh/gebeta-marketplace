# 01 — Scope and Non-Negotiable Rules

## 1. Objective

Deliver a fully integrated Gebeta customer Flutter application that uses the existing Next.js backend, while ensuring every customer-impacting workflow controlled by Super Admin, Manager, Business Owner, or Delivery Partner has a complete customer-side experience.

This work includes:
- Auditing the current Next.js customer implementation and existing backend.
- Auditing every Admin role's pages, actions, data, and permissions.
- Identifying customer-impacting Admin functionality that has no complete customer-side counterpart.
- Implementing the missing customer-side capabilities in Flutter and, where required, the existing Next.js customer website.
- Integrating Flutter with the existing API and shared domain services.
- Verifying end-to-end workflows across all roles and both customer clients.

## 2. One system, not separate applications

The following must be shared:
- User identities and account status.
- Authentication and authorization rules.
- Businesses, branches, products, categories, options, images, prices, stock, and availability.
- Reviews, ratings, moderation state, and public aggregates.
- Promotions, coupons, campaigns, banners, and eligibility.
- Cart/checkout pricing rules and delivery quotes.
- Orders, seller sub-orders, payment records, delivery assignments, and status history.
- Notifications, support tickets, customer addresses, and account preferences.
- Audit history and operational state.

The two customer clients may have different presentation and platform-specific implementation, but they must not have different business outcomes.

## 3. Preserve existing product experience

- Preserve existing Flutter UI/UX, visual identity, navigation, layouts, interactions, and intended functionality.
- Preserve the existing Next.js customer website UI/UX and role dashboards.
- Do not redesign or arbitrarily improve screens during backend integration.
- Add missing customer-facing features using the existing design language and conventions.
- Do not delete, rename, simplify, or replace existing screens unless the user explicitly approves it.
- Keep unrelated refactoring out of scope.

## 4. Customer-impacting Admin functionality

For every Admin feature, determine whether it changes:
1. Customer-visible information;
2. Customer-available actions;
3. Customer eligibility, pricing, or order outcomes;
4. Customer records or communications;
5. Customer access to a service or business.

If yes, define the customer-facing read/action path and implement it where missing.

Examples:
- Admin review moderation must affect which reviews and ratings customers see.
- Business Owner shop promotions must appear on relevant shop/product/deals surfaces and be usable when eligible.
- Super Admin campaign/banner/home-section management must publish content into the customer app.
- Product availability/stock changes must affect customer browsing and checkout.
- Account restrictions must produce appropriate customer-visible access behavior and safe explanations.
- Payment verification must update customer payment status.
- Delivery assignment and progress must update customer tracking.

## 5. Do not confuse customer-facing functionality with Admin-only operations

Do not remove legitimate internal operations. These remain Admin-side:
- Role/permission and staff management.
- Business and delivery partner verification.
- Internal fraud/risk controls.
- Payment reconciliation, settlement, payout, and commission configuration.
- Internal moderation notes and audit logs.
- Provider credentials and integration configuration.
- Incident/system health controls.
- Internal analytics and operational reporting.

A customer counterpart is required only for the customer-visible result or customer-owned action. For example, customers can see payment status and request support, while only authorized Admin staff verify receipts, approve refunds, and reconcile financial records.

## 6. No invented business rules

Preserve existing rules found in code and approved specifications. When unclear, record `NEEDS_DECISION` with:
- Existing behavior and source evidence.
- Competing interpretations.
- Impact on customer/Admin/Flutter.
- Recommended decision, clearly labelled as a recommendation.
Do not silently choose a policy.

## 7. Required status vocabulary

Every audited feature must be classified:
- `VERIFIED`: current implementation and runtime behavior proven.
- `PARTIAL`: some layers or scenarios work, but gaps remain.
- `FRONTEND_ONLY`: UI exists without authoritative backend behavior.
- `MOCK_OR_SIMULATED`: demo, seeded, fake, or simulated behavior.
- `MISSING`: required capability absent.
- `NEEDS_VERIFICATION`: source suggests implementation but evidence is insufficient.
- `INTERNAL_ONLY`: legitimately restricted to Admin/operations.
- `NEEDS_DECISION`: business policy is unresolved.

Never mark a feature `VERIFIED` from a page name or an AI-generated implementation report alone.
