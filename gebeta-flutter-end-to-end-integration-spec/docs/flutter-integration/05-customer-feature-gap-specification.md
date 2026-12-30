# 05 — Missing Customer-Side Feature Specification

This document defines customer-side feature families that must be checked against both Next.js and Flutter. Implement only what is missing or incomplete.

## 1. Shop/business experience

- Shop list and discovery.
- Shop detail: public profile, images, description, hours, branches, address, contact, delivery availability.
- Shop rating, review count, rating distribution, review list, and permitted customer review submission.
- Shop-specific active promotions/deals.
- Branch selection and branch-specific catalog/availability where existing rules support it.
- Closed, suspended, unapproved, temporarily unavailable, and out-of-service states.
- Follow/favorite shop if already part of the product.

## 2. Product experience

- Product listing, search, categories, filters, sorting, pagination.
- Product detail, images, variants/options/customization.
- Current seller price and permitted discount presentation.
- Availability and stock-aware add-to-cart.
- Product rating/reviews and eligible submission.
- Product-specific promotions and clear terms.
- Related products/featured placement only where configured by Admin and already intended.

## 3. Reviews and ratings

- Product reviews.
- Shop/business reviews.
- Branch reviews only if actual business policy requires it.
- Delivery partner reviews only if the current product scope supports it.
- Platform reviews only if the existing Admin domain and product policy define a customer action.
- Review eligibility, one-review/duplicate rules, edit/delete/report rules, and timing must come from verified existing policy or be marked `NEEDS_DECISION`.
- Display only public/approved reviews.
- Reflect moderation status appropriately without exposing internal notes.
- Recompute aggregates from eligible visible records.

## 4. Promotions and discovery

- Platform offers/deals.
- Shop-specific offers.
- Product-specific discounts.
- Coupon entry and validation.
- Campaign/banners/home sections published by Admin.
- Eligibility, expiry, minimum order, usage limits, branch/product targeting, audience restrictions.
- Clear invalid/expired/not-eligible messaging.
- Show actual discount and funding attribution only where customer-facing policy requires it.
- Server computes all discounts and final prices.

## 5. Customer account and communication

- Profile and addresses.
- Notification preferences and inbox.
- Order/payment/delivery updates.
- Support ticket creation, conversation, attachments where supported, and ticket status.
- Feedback entry points.
- Account restrictions and recovery/help behavior.
- Transaction and order history.
- Deep links from notifications to relevant order, promotion, shop, or ticket.

## 6. Do not invent a feature

If an Admin data type exists but its customer meaning is unclear, do not expose it automatically. Confirm:
- Is it intended to be public?
- Who is eligible to see it?
- Is there a customer action?
- What is its lifecycle?
- Does it contain private/internal fields?
Record `NEEDS_DECISION` and continue unrelated work.
