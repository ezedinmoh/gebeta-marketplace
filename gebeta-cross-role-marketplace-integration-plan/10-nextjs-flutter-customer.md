# 10 — Next.js and Flutter Customer Integration

Both customer clients use the same API contracts and business rules. Audit catalog, shop/product detail, cart/checkout, orders/tracking, reviews, promotions, profile, spending, notifications, support and favorites if supported.

Remove sample review generation and local review writes from authenticated production paths. Flutter must use existing repository/provider patterns and typed DTOs; no HTTP in widgets. Keep secure token storage and clear account-scoped cache on logout/account switch.

Invalidate/refetch after Admin product/business/review/promotion changes and customer order/payment/refund/delivery/review actions. Critical cart/checkout/payment operations always revalidate with server. Push is not source of truth.
