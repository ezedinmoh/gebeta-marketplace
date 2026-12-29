# 05 — Customer/Admin Integration Matrix

## Objective

Create the master traceability matrix connecting customer actions, administrative actions, shared services and authoritative records.

## Core principle

Every customer-impacting Admin feature must have a customer-side counterpart. Every customer-generated action must reach the appropriate authorized Admin workflow. Both sides must use the same domain rules and authoritative records.

## Required matrix

For every feature, include:

| Field | Required detail |
|---|---|
| Domain | Product, review, promotion, order, payment, delivery, etc. |
| Customer capability | Customer reads/writes/receives |
| Admin capability | Role and action |
| Shared entity | Authoritative database records |
| Shared service | Server-side business operation |
| API operation | Endpoint/use case |
| Permissions | Actor and resource scope |
| State transition | Before/after and allowed actor |
| Customer effect | What customer sees or can do |
| Admin effect | What admin sees or can do |
| Notification | Required event/recipient |
| Test scenario | Cross-role end-to-end scenario |
| Status | Evidence label |
| Source paths | Exact files/functions |

## Minimum integration domains

### Marketplace
- Product creation/edit/publication ↔ customer product discovery/details.
- Inventory updates ↔ customer availability and checkout prevention.
- Business approval/suspension ↔ shop visibility and ordering eligibility.
- Branch/hours/delivery-zone changes ↔ customer shop availability and delivery quote.
- Product/category visibility ↔ customer browse/search.

### Reviews
- Customer submits product/shop review ↔ Admin moderation and business-owner scoped visibility.
- Admin approves/hides/removes review ↔ customer public review list and aggregate rating.
- Customer reports review ↔ Admin report queue.
- Moderation history ↔ audit log.

### Promotions
- Business Owner requests promotion ↔ Superadmin approval.
- Admin creates/publishes platform promotion ↔ customer deals discovery.
- Business promotion ↔ shop storefront offer.
- Product promotion ↔ product listing/detail discount.
- Coupon configuration ↔ customer coupon validation and checkout.
- Usage limits ↔ atomic promotion redemption record.

### Orders
- Customer places order ↔ business/manager order queue.
- Business updates preparation ↔ customer timeline.
- Ready-for-pickup ↔ delivery availability.
- Delivery updates ↔ customer order tracking.
- Cancellation/refund decision ↔ customer-visible result.

### Payments
- Customer selects payment ↔ Admin finance records.
- Customer submits receipt ↔ authorized review queue.
- Admin verifies/rejects ↔ customer payment status.
- Provider callback ↔ payment transaction and order state.
- Refund action ↔ customer refund status.

### Delivery
- Delivery assignment/self-assignment ↔ customer partner and tracking information.
- Partner status update ↔ customer timeline.
- Location update ↔ authorized customer map view.
- Delivery issue ↔ customer/admin support flow.

### Support and notifications
- Customer creates ticket ↔ authorized Admin/Manager queue.
- Admin response ↔ customer ticket thread.
- Admin announcement/promotion ↔ targeted customer notification.
- Customer preference ↔ notification delivery rules.

## Required integration quality

A feature is not integrated merely because an Admin API and a customer API both exist. Both must call the same domain service or equivalent shared server-side rules and use the same authoritative records.
