# 05 — Spending and Financial Activity

## Existing UI

Next.js `/profile/spending` shows:
- Total Spent (ETB).
- This month amount.
- Number of paid orders this month.
- Last three transaction rows.
- Help/support, FAQs and feedback links.

`/profile/transactions` shows filters: All, Chapa, Transfer, Refunds.

Flutter has corresponding `ProfileSpendingScreen` and `ProfileTransactionsScreen`.

## Existing calculation

`gebeta-nextjs/src/lib/profile.ts` computes:
- paid records where order is not cancelled and paymentStatus is `PAID`, or delivered without checkout data.
- spent = subtotal + delivery fee.
- monthSpent and monthCount by client date comparison.
- rating average from checkout ratings.
- methods = distinct payment method values among paid orders.

This calculation is not a sufficient financial ledger:
- Refunds are not subtracted from net spend.
- Partial refunds are not accounted for.
- Fee inclusion policy is not explicitly governed.
- Parent checkout versus seller-order aggregation can cause double counting if not normalized.
- Transaction rows are generated using `placeholderTransactions`, not directly from Payment and Refund records.

## Required transaction model

Customer transaction history must be built from actual:
- Payment records.
- Receipt submissions.
- Payment verification/rejection.
- Refund requests and decisions.
- Completed refunds.
- Related parent checkout/order references.

Each row should include date, reference, amount, currency, type, status, and safe order link. Never expose internal reviewer notes or reconciliation metadata.

## Required spending definitions

Server must calculate and document:
- Gross paid amount.
- Completed refund amount.
- Net customer spend.
- Month-to-date paid amount.
- Paid checkout count.
- Refund count/amount.
- Outstanding payment amount if useful.

`NEEDS_DECISION`:
- Whether delivery/service fees count in total spent.
- How partial refunds affect net spend.
- Whether rejected/cancelled payments count in transaction volume.
- Date boundary/timezone for monthly totals.
- Whether refunded amount is shown separately or netted from total spent.

Use parent checkout as the customer-facing purchase unit. Never sum every seller child order as if it were a separate customer purchase/payment.
