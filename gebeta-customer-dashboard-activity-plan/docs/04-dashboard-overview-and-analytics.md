# 04 — Dashboard Overview and Analytics

## Existing dashboard

`profile-home.tsx` and Flutter `ProfileScreen` show four cards:
- Total Orders.
- Total Spent.
- Your Rating.
- Payment Methods.

They also show quick actions and the most recent order.

## Problems in current implementation

- Metrics are calculated in the client from an order list, not from a dedicated server-authoritative customer summary.
- `Total Orders` is currently `orders.length`; this can count seller child orders rather than customer parent checkouts depending on adapter mapping.
- `Total Spent` sums subtotal + delivery fee for paid/non-cancelled records. Refund treatment and service fee treatment are not consistently specified.
- The payment methods card counts distinct payment method strings among paid orders. It is not a count of saved cards, bank accounts, or wallet instruments.
- Rating comes from `checkout.rating`; this may be order-level feedback rather than an aggregate customer rating.
- Placeholder fallbacks can make an empty real account look as if it has demo orders or spending.
- Dashboard has no verified comprehensive operation-status summary.

## Required dashboard panels

1. **Account summary:** name, avatar, verification and safe account status.
2. **Order summary:** parent checkout count, active, completed, cancelled.
3. **Financial summary:** paid total, refunds, net spent, current month, transaction count.
4. **Current operation:** active parent order(s), seller progress, payment state, delivery state.
5. **Recent activity:** order created, payment receipt submitted/verified/rejected, seller accepted/preparing, rider assigned/picked up/delivered, refund requested/approved/completed, review moderated, support reply.
6. **Engagement:** reviews submitted, favorites, active promotions/coupons only if actual records exist.
7. **Notifications:** unread count and recent important events.
8. **Quick actions:** preserve existing destinations.

## Proposed customer dashboard summary

Conceptual DTO only; align naming to existing API conventions:
- customer profile summary.
- total parent checkouts.
- active/completed/cancelled checkout counts.
- paid gross amount.
- refunds completed.
- net amount spent.
- current-month totals and order count.
- latest active checkouts.
- recent transactions.
- unread notifications.
- customer-visible alerts.
- review/support summary where implemented.
- generatedAt / data freshness.

Do not create a duplicate dashboard database table. Compose the summary from canonical domain records.
