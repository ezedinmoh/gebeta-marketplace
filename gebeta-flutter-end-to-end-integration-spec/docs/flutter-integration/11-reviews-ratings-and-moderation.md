# 11 — Reviews, Ratings, and Moderation

## 1. Required unified review domain

The historical Next.js audit found Admin review management supporting product, business/branch, delivery/rider, and platform target categories, while the customer review implementation was narrower and used browser storage/sample reviews. Re-check current source; this is a known gap to verify, not a claim about current runtime.

The target is one authoritative review domain shared by customer and Admin workflows.

## 2. Customer capabilities

Implement only review types approved by the existing product policy:
- View product reviews and rating breakdown.
- Submit eligible product reviews.
- View shop/business reviews and rating breakdown.
- Submit eligible shop/business reviews.
- View delivery partner review only if supported by current policy.
- View platform feedback status only if the product defines it as public.
- View own submitted reviews and permitted moderation outcome.
- Edit/delete/report only when explicitly supported by policy.

## 3. Admin capabilities

- Super Admin: platform-wide review moderation.
- Business Owner: own business/product/branch review access and permitted responses.
- Manager: only explicitly assigned moderation scope.
- Delivery Partner: no review moderation unless explicit permission exists.

## 4. Rules

- Server verifies customer identity and review eligibility.
- Enforce purchase/delivery requirement and duplicate policy from source/approved decision.
- Customer cannot set `approved`, `visible`, or moderation status.
- Moderation changes visibility/status and creates audit history; preserve original customer content.
- Public APIs return only public/approved records.
- Aggregates derive from the eligible public set.
- Prevent rating manipulation and cross-tenant access.
- Do not include private moderation notes in customer responses.

## 5. Cross-role workflow

Customer submits shop review → same record appears in authorized Admin queue → Admin approves/hides/rejects according to policy → public shop review list and aggregate update → customer sees permitted outcome → audit event records moderation action.

Repeat for product reviews and each additional supported target type.
