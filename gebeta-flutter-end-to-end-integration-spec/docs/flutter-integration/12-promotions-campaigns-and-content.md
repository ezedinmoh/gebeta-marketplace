# 12 — Promotions, Campaigns, and Customer Content

## 1. Admin features to bridge

Audit existing Super Admin and Business Owner tools for:
- Platform promotions and coupons.
- Business/shop promotions.
- Product-specific discounts.
- Promotion requests and approval.
- Campaigns.
- Banners.
- Featured products.
- Home sections/curated collections.
- Broadcasts and targeted announcements.
- Start/end dates, status, audience, branch/product targeting.
- Usage limits and minimum order rules.
- Funding attribution (platform, business, shared) where represented.

## 2. Customer-side capabilities

- Home campaign/banner display.
- Deals/offers discovery.
- Shop-specific promotion display.
- Product discount display.
- Promotion detail/terms.
- Coupon entry and validation.
- Clear applied, expired, invalid, ineligible, limit-reached states.
- Cart/checkout preview of eligible savings.
- Notifications for relevant published offers when permitted.

## 3. Authoritative calculation

The server determines eligibility and calculates discount. Client-submitted discount values are never trusted. Revalidate at checkout and atomically record usage with order creation.

## 4. Seller price and Gebeta fees

- Seller controls normal product selling price, stock, and seller-funded discounts/promotions within their permissions.
- Seller selling price must not silently include Gebeta delivery/service fees.
- Gebeta independently controls marketplace service fee, delivery fee, and platform promotions.
- Preserve source, ID, amount, and funding attribution for each discount.
- Do not assume all offers stack.
- Do not invent whether a discount is seller-funded, platform-funded, or shared when source data does not define it.

## 5. Customer price transparency

Show final payable amount and applicable delivery/service charges before payment. Explain whether delivery is free or paid and show applied discounts. Existing product presentation policy may determine whether original seller price is displayed, but never mislead customers with hidden charges.

## 6. Acceptance

Business Owner creates a promotion → Super Admin approval if required → promotion becomes active/published → eligible customer sees it in Flutter and Next.js → server validates at checkout → usage is recorded once → Admin reports reflect actual usage and attribution.
