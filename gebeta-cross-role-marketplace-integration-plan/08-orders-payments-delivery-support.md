# 08 — Orders, Payments, Delivery and Support

Use the approved Gebeta order/payment architecture: one customer parent checkout, seller-specific internal orders, centralized customer payment, and consolidated customer tracking with seller fulfillment progress.

- Customer order appears in Admin and correct seller queue.
- Seller preparation transition appears in customer Next.js and Flutter.
- Admin payment verification/rejection appears in both customer clients.
- Refunds update customer financial history and dashboard totals.
- Delivery partner can update only authorized assigned deliveries; customer timeline reflects valid transitions.
- Support ticket and conversation are shared between customer and authorized staff.
- Internal notes remain hidden from customers.

Sellers may view relevant payment status but cannot approve/reject payments or issue refunds. Chapa is not integrated; do not claim or implement it as connected. Do not invent wallet/saved payment methods. Preserve order/payment snapshots and audit transitions.
