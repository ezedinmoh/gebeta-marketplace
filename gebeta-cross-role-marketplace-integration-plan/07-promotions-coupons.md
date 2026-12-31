# 07 — Promotions, Coupons and Campaigns

Audit platform promotions, business promotions, product discounts, coupons, campaigns, banners, eligibility and redemption history.

## Workflows
Admin creates/schedules/publishes/pauses; Business Owner creates or requests per policy; Admin approves where required; customer discovers eligible offer and applies coupon; checkout persists discount/redemption snapshot; Admin sees usage and performance.

## Integrity
Server-authoritative rules; atomic usage caps and per-user limits; expiry/minimum subtotal/eligibility checks; persistent redemption linked to customer/order; funding and discount snapshots; completed orders never retroactively repriced. Do not assume stacking or funding responsibility.

## Initial observation
`src/server/growth/review-promo-service.ts` contains Prisma-backed promotion create/update/redeem functions. `src/services/dashboard/growth-actions.ts` contains local AppData demo promotion/coupon operations. Trace the Admin UI call path to determine which is used.

Next.js and Flutter must show the same active offers and server validation result.
