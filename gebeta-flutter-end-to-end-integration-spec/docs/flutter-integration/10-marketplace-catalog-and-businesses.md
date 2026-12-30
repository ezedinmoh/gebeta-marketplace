# 10 — Marketplace, Catalog, and Businesses

## 1. Admin-to-customer data flow

Super Admin/authorized Manager manages platform-level business approval, categories, and visibility. Business Owner manages authorized shop/branch profile, products, pricing, stock, images, options, and availability. The customer clients read the same published data.

## 2. Customer functionality

Verify and implement where missing:
- Home marketplace content.
- Shop discovery and search.
- Product discovery, search, category filters, sorting, pagination.
- Shop details and branches.
- Product details, images, variants, options, customization.
- Opening hours and temporary closure.
- Delivery serviceability.
- Product and shop availability.
- Featured products and curated sections controlled by Admin.

## 3. Visibility policy

Customer APIs must filter by actual publication/approval/status rules. Do not expose:
- Draft/unpublished products.
- Unapproved or suspended businesses.
- Internal notes or moderation data.
- Private owner/contact details.
- Hidden inventory or internal price fields.

## 4. Inventory and checkout

Display availability as a customer hint, but revalidate stock on add/update/checkout as appropriate. Prevent overselling with server-side transaction/conditional update logic. Define reservation policy only from existing code or approved decision.

## 5. Image delivery

Use existing image/storage adapter and URLs. Flutter must not embed private credentials. Handle missing image, expired URL, and network failure with existing design-compatible fallbacks.

## 6. Acceptance

- Admin changes a product; web and Flutter show the same updated product.
- Business Owner updates price/stock; both customer clients reflect it.
- Unapproved/suspended shop is not purchasable.
- Closed/out-of-stock product cannot bypass server validation.
- Branch-specific availability is correct where supported.
