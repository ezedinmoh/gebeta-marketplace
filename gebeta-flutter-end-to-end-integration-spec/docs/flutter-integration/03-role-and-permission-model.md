# 03 — Role and Permission Model

## 1. Roles in scope

| Role | Primary responsibility | Customer-side impact |
|---|---|---|
| Customer | Discover, purchase, review, track, communicate, manage account | Owns customer actions and records |
| Super Admin | Platform-wide governance and operations | Controls global catalog visibility, promotions, moderation, payment outcomes, settings |
| Manager | Delegated operational management | Actions depend on explicit permission and scope |
| Business Owner | Manages own business/branches/catalog/orders/promotions and permitted reviews | Controls customer-facing shop, products, stock, offers, order preparation |
| Delivery Partner | Handles assigned delivery work | Updates delivery progress and location visible to customer |

The actual current role identifiers and permission implementation must be confirmed from source. Preserve existing identifiers and role distinctions; do not rename roles merely to match this document.

## 2. Authorization principles

- Derive actor identity from a trusted server session or validated bearer token.
- Never trust a client-provided `userId`, `businessId`, `role`, or permission claim without server verification.
- Enforce both role permission and resource scope on the server.
- Business Owner access is limited to authorized business/branch membership.
- Manager access is limited to assigned permissions and organizational scope.
- Delivery Partner access is limited to eligible assigned deliveries and minimum necessary customer details.
- Customer access is limited to own account, addresses, cart, orders, payments, reviews, notifications, and support records.
- Super Admin privileges must be explicit and audited.
- Hiding a button is not authorization.

## 3. Permission families

Define/verify granular permissions for:
- `business.read`, `business.update`, `business.approve`, `business.suspend`
- `branch.read`, `branch.manage`, `branch.availability.manage`
- `catalog.read`, `product.create`, `product.update`, `product.publish`, `product.archive`
- `inventory.read`, `inventory.adjust`
- `order.read.scoped`, `order.accept`, `order.reject`, `order.prepare`, `order.ready`
- `promotion.read.scoped`, `promotion.create`, `promotion.request`, `promotion.approve`, `promotion.publish`
- `review.read.scoped`, `review.respond`, `review.moderate`, `review.hide`
- `payment.read.scoped`, `payment.verify`, `payment.reject`, `refund.manage`
- `delivery.read.assigned`, `delivery.assign`, `delivery.reassign`, `delivery.status.update`, `delivery.location.update`
- `customer.read.limited`, `customer.restrict`, `support.read.scoped`, `support.respond`
- `notification.publish`, `settings.manage`, `rbac.manage`, `audit.read`, `reports.read`

These are permission concepts, not a demand to rename existing permission keys. Map the existing implementation first.

## 4. Customer-facing consequence mapping

Every Admin mutation must declare its effect:
- Public content: customer API query and screen update.
- Price/stock/availability: product detail, cart, quote, checkout validation.
- Promotion: discovery, eligibility, coupon validation, price calculation.
- Review moderation: visibility, aggregates, customer feedback state.
- Payment: customer payment status, receipt result, transaction history.
- Order processing: order timeline and notifications.
- Delivery: customer tracking and delivery status.
- Account restriction: customer authentication/access and safe explanation.
- Support response: customer ticket thread and notification.

## 5. Audit and privacy

Audit sensitive actions with actor, action, target, previous/new state where safe, reason, timestamp, and correlation ID. Never expose internal moderation notes, financial risk signals, provider secrets, or private data through customer APIs.
