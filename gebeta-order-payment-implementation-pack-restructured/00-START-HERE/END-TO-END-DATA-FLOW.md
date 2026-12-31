# End-to-End Data Flow

1. Customer signs in through the existing shared authentication system.
2. Customer browses backend catalog/seller/inventory data.
3. Customer adds items to a server-authoritative cart; client may cache presentation data only.
4. Backend produces a checkout quote from current prices, stock, promotions and approved fee rules.
5. Customer supplies a validated delivery address/location. Checkout stores the required order-time snapshot.
6. Backend revalidates quote and stock, then creates the parent order and seller child allocations atomically and idempotently.
7. Customer selects an enabled payment method configured by Admin.
8. For manual transfer, customer submits payment evidence/receipt through secure upload and a payment submission API. Status becomes pending verification.
9. Admin reviews evidence and approves/rejects with authorization, reason and audit record. Only approval sets paid status.
10. Customer sees payment status and order history in either client. Both clients read the same backend state.
11. Seller processes only its allocated child order. Backend derives parent aggregate fulfilment status.
12. Delivery assignment and transitions are recorded under authorized delivery/admin roles; customer tracking reads persisted state.
13. Notifications communicate changes but never replace or mutate authoritative order/payment state.
14. Cancellation/refund exceptions follow approved policies and preserve financial/order audit history.

Every step must be verified across Flutter, Next.js customer, backend, Admin and SQLite as applicable. Do not implement a UI-only flow that bypasses the backend.
