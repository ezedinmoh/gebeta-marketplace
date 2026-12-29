# 03 — Customer Feature Inventory

## Objective

Document all customer-facing functionality that exists, its current behavior, and its backend requirements.

## Known customer surface areas

The uploaded project includes routes for:
- Marketplace home and discovery
- Shop listings and shop details
- Menu, product details and product customization
- Cart/bag and checkout
- Order placement, history, detail and live tracking
- Account creation, login, verification, password recovery
- Customer profile and profile management
- Spending, transactions and feedback
- Support
- Delivery-related information

The agent must inspect actual code and must not infer functionality from route names alone.

## Feature-by-feature audit

For every customer feature, record:
1. User goal and current flow.
2. Entry point and route.
3. UI components and interaction.
4. Data read and displayed.
5. Data written or mutation.
6. Current service and function.
7. Persistence mechanism.
8. Authentication requirement.
9. Business rules and validation.
10. Related Admin/Manager/Business Owner/Delivery Partner capability.
11. Whether a missing customer counterpart exists.
12. Evidence status and source paths.

## Required customer domains

### Identity and profile
- Registration and login
- Verification and recovery
- Session lifecycle
- Profile data and contact information
- Addresses
- Privacy and notification preferences
- Account status and restrictions

### Marketplace
- Shop discovery and detail
- Branch/location availability
- Product discovery, details and options
- Search, filtering and sorting
- Category navigation
- Product availability
- Business operating status
- Featured products, shops, banners and home content

### Shopping
- Cart persistence
- Quantity and option selection
- Wishlist/favorites if present
- Delivery address selection
- Delivery quote
- Coupon/promotion application
- Checkout validation
- Idempotent order placement

### Orders and payments
- Order history/detail
- Order status and timeline
- Cancellation eligibility
- Payment selection and status
- Transfer receipt submission
- Transaction history
- Refund status where supported

### Reviews and support
- Product reviews
- Shop/business reviews
- Branch reviews if required
- Delivery partner reviews if required
- Review eligibility and moderation visibility
- Report/review feedback
- Support ticket and message lifecycle

### Delivery and communication
- Delivery tracking
- Delivery partner information
- Contact actions
- Location updates
- Delivery issue reporting
- Notifications and preferences

## Mandatory customer gap investigation

Explicitly inspect these suspected gaps:
- Admin business/shop review management versus customer shop-review UI.
- Admin promotion/coupon/campaign system versus customer discovery and checkout.
- Admin campaign/banner/home-section management versus customer home content.
- Admin account restrictions versus customer-facing account state/feedback.
- Admin delivery assignment/status versus customer tracking.
- Admin payment verification/refunds versus customer payment history/status.
- Admin support management versus customer support experience.

Do not add all proposed features automatically. Confirm whether they are already present, incomplete, or genuinely missing.
