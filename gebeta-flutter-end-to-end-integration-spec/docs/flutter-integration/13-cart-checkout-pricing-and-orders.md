# 13 — Cart, Checkout, Pricing, and Orders

## 1. Cart

Audit existing cart persistence and guest behavior. Do not invent whether the cart is local, server-persisted, or guest-mergeable. Preserve intended behavior and define authoritative server validation.

## 2. Checkout quote

Server recalculates:
- Product and option prices.
- Quantity and availability.
- Seller discounts.
- Eligible Gebeta promotions.
- Delivery fee and service fee.
- Delivery coverage and constraints.
- Final payable amount.

Client displays server quote and requests re-quote when relevant inputs change.

## 3. Multi-seller order model

- One customer cart and one checkout, even when products belong to multiple sellers.
- One customer-facing parent order ID.
- Backend creates separate internal seller orders grouped by seller.
- Parent order includes all order items; each seller order includes only that seller's items.
- One centralized customer payment linked to the parent order.
- Customer sees one consolidated order and tracking experience with seller fulfillment progress.
- Use transaction-safe order creation and idempotency.
- Preserve immutable snapshots of product, seller, quantity, price, discounts, fees, and relevant totals.
- Parent status cannot be completed until all required seller fulfillment and delivery work is complete.

## 4. Seller workflow

Business Owner/authorized Manager sees only own seller orders and required customer/delivery details. They can perform only allowed preparation/fulfillment transitions. They cannot alter centralized payment status or another seller's order.

## 5. Cancellation

Cancellation eligibility, partial cancellation, stock restoration, fee handling, and refund consequences must follow existing rules or be marked `NEEDS_DECISION`.

## 6. Cross-client consistency

An order created from Flutter must appear in Next.js customer order history and the correct Admin/Business Owner queues. An order created from Next.js must appear in Flutter. All clients read the same status history and totals.
