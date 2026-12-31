# 11 — Backend Data Contracts and Read Models

## Existing backend domains reported in source

- User, Role, Session, RefreshToken, VerificationToken, DeviceToken, AuditLog.
- Business, Category, Product, SellerApplication.
- Checkout parent, Order seller sub-order, OrderItem snapshots, OrderStatusEvent.
- Payment, Refund, FeeConfig.
- Rider, DeliveryAssignment, DeliveryLocationPing.
- Review, Promotion, PromotionRedemption.
- SupportTicket, SupportMessage, Notification.

The implementation report describes API routes for auth, vendors/products, checkout quote, orders, payments/refunds, seller orders, admin orders/fees, promotions, deliveries, tracking, notifications and support.

## Customer read model requirements

Prefer a composed server-side dashboard query/read model returning:
- Profile summary.
- Parent checkout counts by state.
- Active operation summaries.
- Financial aggregates from Payment/Refund/Checkout.
- Recent parent checkouts.
- Recent customer-visible transactions.
- Unread notifications.
- Review summary and customer review statuses.
- Support ticket summary.
- Optional favorites/promotions only when those domains are actually persisted.

Do not create a separate dashboard table unless justified by performance and maintained from canonical domain events.

## API reuse rules

1. Inspect current OpenAPI and actual route handlers.
2. Reuse existing `/orders`, `/orders/[id]`, `/payments`, `/payments/[id]`, `/notifications`, `/support/tickets`, `/reviews`, `/promotions` where they provide correct customer scope.
3. Add only missing customer profile/preferences/media/export/address endpoints.
4. Add a dashboard aggregate only if the current APIs require excessive sequential calls or cannot provide correct summary semantics.
5. Use shared DTOs and identical contracts for web and Flutter.
6. Keep response fields customer-safe and never return raw DB records.
