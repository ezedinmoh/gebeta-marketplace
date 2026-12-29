# 06 — Missing Customer-Side Features

## Objective

Identify customer experiences that are missing or incomplete relative to the Admin capabilities found in the repository.

## Suspected gaps from static inspection

### 1. Shop/business reviews
The Admin review domain includes business/branch targets. The customer product review experience exists, while the inspected shop page showed rating/count information without an equivalent customer shop-review experience.

Required investigation:
- Confirm whether shop review UI exists elsewhere.
- Identify current rating source and whether it is seeded/static.
- Define customer eligibility and review frequency.
- Add customer review list, rating summary, submission flow and report flow only if genuinely absent.
- Connect to Admin moderation and business-owner scoped view.

### 2. Full promotion/coupon experience
Admin includes a richer promotion and coupon system than the simpler static coupon path found in checkout.

Required investigation:
- Customer deals page/section.
- Shop-specific offers.
- Product-specific discounts.
- Coupon application and validation.
- Promotion expiry and eligibility feedback.
- Campaign/banner/home-section rendering.
- Accurate original/discounted prices.
- Server-authoritative checkout totals.

### 3. Campaigns, banners and homepage sections
Verify whether Admin-managed marketing content is actually reflected in the customer home page. Trace publication state, audience, schedule, targeting and fallback behavior.

### 4. Delivery updates
Verify whether all Admin/Delivery Partner delivery status changes are reflected in customer order tracking and whether location is genuinely live or only simulated.

### 5. Payment and refund visibility
Verify that all payment verification, rejection, refund and settlement-related customer effects are represented in customer transaction/order views. Internal finance details should remain private.

### 6. Support and announcements
Verify that Admin support responses and broadcasts appear in customer support/notification experiences with correct audience and privacy rules.

## Feature addition policy

Do not redesign existing customer screens. Prefer adding the smallest missing customer-facing experience that fits existing design patterns. New UI must be explicitly identified as a required missing capability and must preserve the established design system.

## Required output

For each gap:
- Evidence and source paths
- Existing Admin capability
- Existing customer capability
- Exact missing behavior
- Proposed customer route/component or integration point
- Required entities and service operations
- Permissions and eligibility rules
- Acceptance tests
- Dependencies and open questions
