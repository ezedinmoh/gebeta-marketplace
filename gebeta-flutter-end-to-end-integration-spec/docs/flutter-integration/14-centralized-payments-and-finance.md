# 14 — Centralized Payments and Finance

## 1. Current payment scope

The currently binding implementation scope is **Direct Payment only**. Do not add Chapa or claim Chapa is integrated. Inspect the existing Direct Payment workflow to determine its exact instrument and instructions; do not assume bank transfer, Telebirr, cash, or another provider unless source/configuration proves it.

## 2. Centralized ownership

Gebeta controls:
- Customer payment lifecycle.
- Receipt verification/rejection.
- Payment status.
- Payment records and financial reconciliation.
- Refund decisions and execution.
- Platform fees and financial configuration.

Customers pay Gebeta, not individual sellers.

## 3. Customer capabilities

- View available Direct Payment instructions.
- Submit receipt/proof if the current flow requires it.
- View pending/submitted/paid/rejected/refunded status.
- View payment history and relevant transaction details.
- See safe rejection reason and resubmission path if allowed.
- Request refund where policy permits and follow outcome.

## 4. Seller capabilities

Sellers may see the payment status needed for their orders and customer-paid amount attribution for their own items. Sellers cannot:
- Verify or reject receipts.
- Mark payment paid/unpaid.
- Change payment records.
- Issue refunds.
- Manage platform financial configuration.

Seller visibility is not seller settlement or payout. Commission, settlement, and payout rules remain separate and must not be invented.

## 5. State model

Use existing enums if correct. At minimum, distinguish states such as:
`UNPAID`, `PENDING`, `PAYMENT_SUBMITTED`, `PAID`, `REJECTED`, `REFUNDED`, `PARTIALLY_REFUNDED`.
Do not merge payment state with order or delivery state.

## 6. Integrity

- Customer cannot submit a trusted paid status.
- Receipt storage uses secure file references.
- Admin verification is permission-controlled and audited.
- Payment actions are idempotent.
- Parent order has one centralized customer payment lifecycle.
- Customer, seller, and Admin views read the same payment record with role-appropriate fields.
- Never expose private financial details or another seller's data.
