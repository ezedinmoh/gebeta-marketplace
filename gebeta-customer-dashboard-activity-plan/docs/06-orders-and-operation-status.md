# 06 — Orders and Operation Status

## Existing customer surfaces

Next.js and Flutter both have:
- `/orders` list.
- `/orders/[id]` detail.
- `/orders/[id]/live` tracking.
- `/order-placed/[id]` confirmation.
- `/track` public progress lookup.
- Profile order history with filters/search.

Profile history filters currently include All, Delivered, Preparing, On the Way, plus search by order ID or food name.

## Required status model

Display distinct status dimensions:
- Parent checkout/order status.
- Each seller sub-order fulfillment status.
- Centralized payment status.
- Delivery assignment/status.
- Refund status.

Do not flatten payment and delivery into one generic status.

## Customer-visible operation timeline

Use server status events:
- Checkout placed.
- Payment pending / receipt submitted / verification pending / paid / rejected.
- Seller accepted / preparing / ready.
- Rider assigned.
- Picked up.
- Delivered.
- Cancellation requested/confirmed.
- Refund requested/approved/rejected/completed.

Use actual backend state events and timestamps. Do not allow customer taps or demo timers to advance fulfillment.

## Multi-seller rules

- One customer-facing parent checkout/order code.
- Seller sub-orders grouped beneath it.
- One centralized customer payment.
- Dashboard counts one parent checkout, not N seller orders.
- Consolidated tracking shows each seller's fulfillment state.
- Parent completion is derived from all required seller and delivery operations.

## Required Flutter work

Current `GebetaOrdersState.orders` reads synchronous local repository data. Replace this with async API-backed repository/state, preserve current UI, and support loading/error/empty/refresh. API methods already exist for list/detail/cancel/track and should be reused where their contracts match.
