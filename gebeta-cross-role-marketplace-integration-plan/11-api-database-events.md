# 11 — API, Database, Events and Consistency

Reuse existing `/api/v1/` routes and Prisma models where correct. Add endpoints/models only when Phase 0 proves a gap. Standardize typed request/response/error envelopes, pagination, server-derived identity, explicit scope and idempotency for retry-sensitive writes.

Use foreign keys, unique/index constraints, transactions, conditional stock/coupon updates, immutable order/payment snapshots, safe archive semantics, consistent timestamps and append-only audit history. Separate public/customer/private/owner/Admin DTOs; never serialize Prisma models wholesale.

Candidate domain events: `business.activated`, `business.suspended`, `product.published`, `product.unavailable`, `review.submitted`, `review.approved`, `review.hidden`, `promotion.published`, `order.status_changed`, `payment.verified`, `refund.completed`, `delivery.status_changed`. Events drive notifications/audit/cache invalidation. Use transactional outbox if asynchronous delivery is introduced.

Database is authoritative. Define cache invalidation/refetch across all clients. Test concurrent stock decrement, coupon redemption, product disable during checkout, business suspension, and simultaneous moderation.
