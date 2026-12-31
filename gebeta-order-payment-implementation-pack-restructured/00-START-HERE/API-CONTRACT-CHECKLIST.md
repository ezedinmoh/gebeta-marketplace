# API Contract Checklist

This is a checklist, not a license to invent route names. Audit existing routes first and preserve compatible routes where possible. For every endpoint document method/path, auth, role, request/response DTO, validation, status/error codes, ownership scope, idempotency/concurrency behavior and tests.

- Catalog, seller, product and inventory reads
- Cart read/add/update/remove/clear
- Checkout quote and quote refresh/expiry
- Address CRUD and delivery location validation
- Parent order creation and customer order listing/detail
- Payment method configuration and selection
- Secure receipt upload and payment evidence submission
- Customer payment status and resubmission/retry
- Admin payment queue/detail/approve/reject
- Seller child-order queue/detail/state transitions
- Delivery assignment and lifecycle/tracking
- Notifications list/read/preferences if supported
- Cancellation/refund request, review and status

All routes must derive identity from verified sessions/tokens. Never accept client-supplied owner IDs as authority. Validate payloads server-side and return consistent errors. Do not expose private receipt URLs or internal records to unauthorized roles.
