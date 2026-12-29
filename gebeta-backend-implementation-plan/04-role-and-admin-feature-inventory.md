# 04 — Role and Admin Feature Inventory

## Objective

Inventory every administrative capability and establish the exact actor, scope, business rule and customer impact.

## Roles to inspect

- Superadmin (`super_admin`)
- Manager (`manager`)
- Business Owner / Seller (`seller` in current type definitions)
- Delivery Partner (`delivery`)
- Customer (`customer`)

The names above are known from the archive's role union. Verify actual labels, route guards and permissions in the current repository.

## Role inventory template

For every role, record:
- Route/page
- Navigation item
- Action or command
- Service function
- Entity affected
- Read/write behavior
- Role and permission check
- Business/branch/resource scope
- Current persistence
- Customer-visible consequence
- Audit requirement
- Evidence status

## Superadmin areas to inspect

- Platform overview/activity
- Business applications and approval
- Business/shop management
- Customer/account management
- Products and categories
- Orders
- Delivery and rider operations
- Payments, receipts, refunds and finance
- Commissions, settlements and payouts
- Promotions, coupons, campaigns and banners
- Reviews and moderation
- Reports and performance
- Roles, permissions and team
- Notifications and support
- Platform settings and integrations
- System health, incidents and audit history

## Manager areas

Determine exact permissions rather than assuming Manager can perform all Superadmin actions. Inspect:
- Order processing
- Product/catalog management
- Customer support
- Payment or receipt review, if permitted
- Delivery coordination
- Reports
- Team/branch scope
- Settings

## Business Owner areas

Inspect:
- Business profile and verification
- Branches and operating hours
- Products, categories, options and images
- Inventory and availability
- Orders
- Promotions and coupon requests
- Reviews and responses/moderation capabilities
- Finance, commissions and earnings
- Reports
- Team/manager access
- Business settings

## Delivery Partner areas

Inspect:
- Profile and settings
- Availability
- Available deliveries
- Self-assignment eligibility
- Assigned deliveries
- Pickup and delivery transitions
- Live location
- Customer contact
- Delivery history and earnings, if present

## Admin-only classification

Keep legitimate internal features internal. Examples include:
- RBAC and staff/team administration
- Business/rider verification
- Provider credentials and integration configuration
- Platform incidents and system health
- Internal audit logs and moderation notes
- Commission/settlement policy configuration
- Fraud/risk and operational controls

Do not delete an Admin feature simply because it has no customer screen. Instead, classify it as `INTERNAL_ONLY` with its business reason.

## Customer-impacting classification

An Admin action is customer-impacting if it changes what a customer can discover, buy, pay, review, receive, track, access, or dispute. It requires a customer-facing outcome, even if that outcome is a status message or restricted visibility rather than a new page.
