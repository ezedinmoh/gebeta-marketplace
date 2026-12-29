# 12 — Proposed Database Domain Model

## Objective

Prepare a relational domain model that supports all customer and administrative workflows without duplicating records.

**This document is a design checklist, not an approved Prisma schema.** The actual schema must be finalized only after the source audit and open business decisions are resolved.

## Candidate domains and entities

| Domain | Candidate entities |
|---|---|
| Identity | User, Session, VerificationToken, PasswordResetToken |
| Authorization | Role, Permission, UserRole, RolePermission, RoleAssignmentScope |
| Customer | CustomerProfile, Address, CustomerPreference |
| Business | Business, Branch, BusinessMember, BusinessApplication, OperatingHours |
| Catalog | Category, Product, ProductVariant/Option, ProductImage |
| Inventory | Inventory, StockMovement |
| Shopping | Cart, CartItem, WishlistItem, FollowedBusiness |
| Reviews | Review, ReviewReport, ReviewResponse, ReviewModerationEvent |
| Promotions | Promotion, PromotionTarget, Coupon, PromotionUsage, PromotionApproval |
| Marketing | Campaign, Banner, HomeSection, Broadcast |
| Orders | Order, OrderItem, OrderEvent, OrderAddressSnapshot |
| Payments | Payment, PaymentAttempt, PaymentTransaction, PaymentReceipt |
| Finance | Refund, Settlement, Payout, CommissionRule, FinanceEvent |
| Delivery | Delivery, DeliveryAssignment, DeliveryStatusEvent, DeliveryLocation, DeliveryIssue |
| Communication | Notification, NotificationPreference, Conversation, Message |
| Support | SupportTicket, SupportMessage |
| Governance | AuditLog, SystemSetting, IntegrationConfig, Incident |

## Modeling rules

### Identity and membership
- Separate identity from role assignment.
- Support explicit Business Owner and Manager membership/scope.
- Do not assume one user can have only one role unless confirmed.
- Store password hashes only; never plaintext passwords.
- Session and verification tokens must be secure and revocable.

### Business and branch
- Decide whether `vendor`, `business`, `shop` and `seller` are synonyms or distinct concepts.
- Business and branch publication/operating state must be explicit.
- Branch-specific availability and delivery coverage must be modeled if used by checkout.

### Product and inventory
- Decide whether variants/options have separate stock and price.
- Track stock movements where operationally required.
- Use transactions/conditional updates to prevent overselling.
- Preserve historical order item snapshots.

### Reviews
- Decide whether to use a polymorphic target (`targetType` + `targetId`) or explicit nullable relations.
- Enforce target validity and eligibility in application logic and constraints where possible.
- Keep review content separate from moderation events.
- Calculate public aggregate rating from eligible visible records, not hard-coded demo values.

### Promotions
- Model scope explicitly: platform, business, branch, product or combinations.
- Represent funding source if the current business rules require it.
- Store schedule, status, minimum order, discount type/value, limits and audience.
- Record redemption by customer/order.
- Ensure redemption is concurrency-safe.

### Orders
- Determine whether one cart/checkout may span multiple businesses. If yes, decide whether it creates one parent checkout with child shop orders or a single multi-vendor order.
- Store item price, quantity, selected options, discount allocation, delivery fee and address snapshots.
- Separate order status from payment and delivery status.

### Payments and finance
- Separate Payment, PaymentAttempt, provider Transaction, Receipt, Refund, Settlement and Payout.
- Store provider references and verified timestamps.
- Do not let provider state silently overwrite internal order state.
- Audit manual verification and finance operations.

### Delivery
- Separate Delivery from Order.
- Model assignment history, current partner, state events and location retention.
- Protect location access and minimize stored personal data.

### Files
- Store file metadata and storage key in database; keep bytes in storage adapter.
- Support local and Cloudinary adapters without changing domain services.

## Required schema deliverables

- ER diagram
- Entity dictionary
- Relationship and cardinality table
- Unique/index/foreign-key constraints
- Delete/archive policy
- Sensitive field classification
- Seed data plan
- SQLite compatibility notes
- PostgreSQL migration notes
- Open decisions and alternatives


## Mobile Auth, Push & Idempotency Entities (Review Correction)

- `RefreshToken`: hashed rotating refresh token, `userId`, `deviceInfo`, `expiresAt`, `revokedAt`, `replacedById` (supports Flutter Bearer token rotation and revocation).
- `DeviceToken`: `userId`, `platform` (`android` | `ios` | `web`), `token`, `active`, `lastSeenAt` (supports push notifications & deep-link delivery).
- `IdempotencyKey`: `key`, `scope`, `userId`, `requestHash`, `responseStatus`, `responseBody`, `expiresAt` (supports retry-safe checkout, payment, and order mutations across web and mobile).
