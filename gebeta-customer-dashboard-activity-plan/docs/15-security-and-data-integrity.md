# 15 — Security and Data Integrity

- Derive customer identity from authenticated session/token; never trust customerId in request body.
- Enforce ownership on every profile, address, order, payment, refund, review, notification, support and favorite endpoint.
- Prevent IDOR and mass assignment.
- Do not serialize raw Prisma records.
- Keep password hashes, refresh/access tokens, OTPs, internal review notes, payment reconciliation fields and staff-only support notes out of customer responses.
- Store Flutter tokens only in platform secure storage.
- Keep web auth in secure HttpOnly cookie/session model.
- Clear user-specific cache on logout/account switch.
- Do not cache one customer's dashboard data under another customer's query key.
- Rate-limit phone/email verification, profile mutations, exports and deletion.
- Secure profile media upload; do not accept arbitrary external URLs/data URIs as trusted persisted assets.
- Financial totals must use authoritative integer/decimal values and immutable checkout snapshots.
- Refunds must reconcile against actual payments.
- No local demo fallback in signed-in views.
- Failed mutations must never show success before server confirmation.
