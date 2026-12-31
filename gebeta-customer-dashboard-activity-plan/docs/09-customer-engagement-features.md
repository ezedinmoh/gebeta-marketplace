# 09 — Customer Engagement Features

## Existing code evidence

The client shopping state contains:
- Favorites/saved product IDs.
- Followed store IDs.
- Claimed coupon IDs.
- Cart.
These are persisted locally in Flutter and/or Next.js local app store.

The Flutter API service has review submission/list, promotion redemption, campaign list and banner list methods. Next.js API bindings include review/promotion/catalog functions. This does not establish complete UI integration.

## Required audit and integration

### Favorites and followed shops
- Determine exact current customer UI entry points and saved filter behavior.
- If feature is retained, persist customer favorites/follows on server.
- Synchronize across Flutter/web.
- Ensure removed/unavailable products render safely.

### Reviews and ratings
- Customer can see their submitted reviews and moderation status.
- Product/shop review submission and list must use server records.
- Enforce purchase eligibility and dedupe according to the unresolved review policy.
- Display pending/approved/hidden states accurately.
- Do not use order rating as an assumed account-wide rating metric.

### Promotions and coupons
- Discover active customer-eligible platform and seller promotions.
- Explain restrictions/expiry/minimum subtotal.
- Apply and preview through server quote.
- Display applied discount and funding attribution only as approved.
- Sync claims/redemptions between clients.
- Do not trust local coupon state for final price.

### Cart
Cart may remain device/local for responsive UX, but server quote must validate current product availability, prices, promotions and fees before checkout. If cross-device cart sync is desired, add it as a separately approved capability.
