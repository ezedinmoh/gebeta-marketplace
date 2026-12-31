# 05 — Products, Catalog and Inventory

## Operations
Create/edit product; category; image; options/variants; price/discount; business/branch association; publish/unpublish; available/unavailable; archive/delete; stock update; bulk operations if present.

## Integrity
Server validates ownership, price, stock and business status. Use atomic stock reservation/decrement to prevent overselling. Preserve order-item snapshots. Archive rather than physically delete where order/review history depends on product identity. Validate media type/size and secure storage.

## Customer consistency
Verify home, menu, search, category, shop storefront, product details, recommendations, cart, checkout and Flutter. A disabled product must not remain purchasable from stale cache/cart; checkout must revalidate availability, price, stock and business/branch status.

## `NEEDS_DECISION`
Is stock tracked or optional? Is availability per business or branch? At what level are variants stocked? Can products with order history be deleted? What should happen to cart lines after disable/price change?
