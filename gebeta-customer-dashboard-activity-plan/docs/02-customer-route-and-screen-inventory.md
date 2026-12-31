# 02 — Customer Route and Screen Inventory

## Next.js customer routes from `gebeta-nextjs/docs/source-audit.md`

### Storefront and commerce
`/`, `/menu`, `/shops`, `/shop/[id]`, `/product/[id]`, `/product/[id]/customize`, `/cart`, `/checkout`, `/orders`, `/orders/[id]`, `/orders/[id]/live`, `/order-placed/[id]`, `/track`, `/delivery`, `/sell`, `/seller`, `/privacy`, `/terms`, `/welcome`.

### Authentication and onboarding
`/login`, `/create-account`, `/account-created`, `/forgot-password`, `/reset-password`, `/verify-email`, `/auth/callback`.

### Customer profile/account
`/profile`, `/profile/manage`, `/profile/manage/cover`, `/profile/manage/name`, `/profile/manage/notifications`, `/profile/manage/password`, `/profile/manage/phone`, `/profile/manage/privacy`, `/profile/orders`, `/profile/spending`, `/profile/support`, `/profile/transactions`, `/profile/feedback`.

The source audit also identifies redirects `/account -> /profile` and `/bag -> /cart`.

## Flutter customer routes from `gebeta-flutter/lib/app/router.dart`

- Storefront: `/`, `/menu`, `/shops`, `/shop/:id`, `/product/:id`, `/cart`.
- Checkout/order: `/checkout`, `/order-placed/:id`, `/orders`, `/orders/:id`, `/orders/:id/live`, `/track`.
- Profile/account: `/account`, `/profile`, `/profile/manage`, `/profile/manage/:kind`, `/profile/orders`, `/profile/transactions`, `/profile/spending`, `/profile/support`, `/profile/feedback`.
- Auth/legal/onboarding: `/welcome`, `/login`, `/create-account`, `/verify-email`, `/account-created`, `/forgot-password`, `/reset-password`, `/auth/callback`, `/privacy`, `/terms`.
- Seller application entry: `/sell`.

## Existing dashboard content

The Next.js customer profile home has:
- Welcome/profile header and avatar.
- Total Orders.
- Total Spent.
- Your Rating.
- Payment Methods.
- Quick actions: Browse Food, Track Order, My Orders, Spending, Profile Management, Help & Support.
- Recent Order card.

Flutter `ProfileScreen` mirrors these metrics and quick actions and has a Recent Order card. It also shows a guest/sample-profile notice.

## Existing profile management controls

Flutter and Next.js profile screens expose:
- Change name.
- Change phone.
- Change password.
- Cover/profile photo.
- Privacy & Security.
- Notification preferences.
- Logout.
- Spending, transactions, orders, support and feedback routes.

The existing UI and route inventory must be preserved. This work is an integration project, not a redesign.
