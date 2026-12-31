# 14 — Cross-Role and Cross-Client Consistency

## Cross-client scenarios

- Edit name in Flutter → Next.js shows the same name.
- Change profile image on web → Flutter shows it.
- Update phone and complete verification on one client → both show verified current number.
- Change notification preferences on either client → same persisted preferences.
- Place order on web → Flutter dashboard and history update.
- Place order in Flutter → Next.js dashboard and history update.
- Admin verifies/rejects payment → customer payment/transaction status updates on both clients.
- Seller changes fulfillment status → customer order timeline updates on both clients.
- Delivery partner updates assignment/location/status → customer tracking reflects it.
- Refund approved/completed → transaction list and net spending update on both clients.
- Review moderated → customer review state updates.
- Support staff replies → customer ticket thread and notifications update.

## Admin-to-customer feature bridge

For every Admin/Manager/Business Owner/Delivery Partner operation, record:
- Actor and permission.
- Entity changed.
- State transition.
- Customer impact.
- Customer page/card/timeline that reflects it.
- Whether customer action is allowed.
- Whether the feature is internal-only.

Examples:
- Payment verification is Admin-only; customer sees status and receipt outcome.
- Refund processing is Gebeta-only; customer sees refund request/result/history.
- Seller fulfillment update is seller-scoped; customer sees progress.
- Rider assignment/status is operations-controlled; customer sees delivery status.
- Review moderation is Admin-controlled; customer sees moderation outcome.
- Promotion creation is Admin/seller controlled; customer sees eligible promotion and applied discount.
- Internal settlements, role permissions, audit logs and staff notes remain internal.
