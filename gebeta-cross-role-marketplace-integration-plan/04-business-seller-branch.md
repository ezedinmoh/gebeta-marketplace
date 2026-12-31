# 04 — Business, Seller and Branch Lifecycle

## Workflows
Seller application → Admin review → approval/rejection/request changes → real owner/business association → business profile → verification → publication/operational status → branch lifecycle → staff assignment if supported → suspension/closure/reactivation.

## Verify database relations
User↔roles; User↔Business ownership; Business↔Branch if supported; SellerApplication↔applicant/reviewer/resulting business; lifecycle/audit history. Do not add a Branch model merely because a UI label says branch. Determine whether branches are separate entities or existing Business records.

## Keep statuses distinct
Account/verification status, marketplace visibility/publication, operational open/closed/unavailable, branch availability and ordering eligibility must not be collapsed into one boolean.

## Customer impact
Correct storefront visibility, address, hours, availability and ordering eligibility in Next.js and Flutter. Disabling a branch must not rewrite historical orders. Define effects on active carts and pending orders.

## `NEEDS_DECISION`
Is branch a separate entity? Can an owner manage multiple businesses? Are products/stock/prices shared or branch-specific? Can staff be assigned per branch? What happens to active carts/orders after branch disablement?
