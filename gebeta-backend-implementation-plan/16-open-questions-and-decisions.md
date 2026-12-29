# 16 — Open Questions and Decisions

## Objective

Prevent the agent from silently inventing business rules. Record each ambiguity, alternatives, impact and required owner decision.

## Required decision register

For each question record:
- ID
- Question
- Evidence/source paths
- Current observed behavior
- Option A / Option B
- Consequences
- Recommended option (if evidence supports one)
- Decision owner
- Status: OPEN / DECIDED / BLOCKED
- Decision date

## Initial questions to investigate

### Domain and ownership
1. Are vendor, business, shop and seller synonyms or separate entities?
2. Can a user have multiple roles?
3. Can a business have multiple owners?
4. Can a Manager access multiple businesses or branches?
5. Can one business have multiple branches and branch-specific catalogs?

### Orders and checkout
6. Can one checkout contain products from multiple shops?
7. If yes, does it create a parent checkout and multiple shop orders?
8. Are orders accepted automatically or by Business Owner/Manager?
9. What are exact cancellation windows and role permissions?
10. Are partial cancellations or partial refunds supported?

### Reviews
11. Is a review allowed only after a completed order?
12. Can a customer review a shop, branch, product and delivery partner separately?
13. Can a customer edit/delete a review?
14. Is one review allowed per order item or per product/customer?
15. Can a Business Owner publicly respond?
16. Which moderation states are public?

### Promotions
17. Can promotions target platform, shop, branch, product or combinations?
18. Can multiple discounts stack?
19. Who funds each promotion?
20. Are coupons single-use per customer, global-use-limited or both?
21. How are discounts allocated across multi-shop orders?
22. What happens if a promotion expires between cart and checkout?

### Payments and finance
23. What exact payment methods are currently intended?
24. What is the manual transfer verification process?
25. Which role can verify receipts?
26. What are refund rules and approval thresholds?
27. How are commission, settlement and payout calculations defined?
28. What is the authoritative source of payment confirmation?

### Delivery
29. What are exact self-assignment eligibility rules and distance limits?
30. Can a partner hold multiple active deliveries?
31. How is a delivery partner selected or reassigned?
32. Which actors can see live location and for how long?
33. What is the fallback when GPS/network is unavailable?

### Authentication and account
34. Are email and phone both required to verify?
35. Is password recovery email, SMS or both?
36. Are social logins intended?
37. What happens to active sessions after suspension or role change?

### Technical
38. Confirm current Next.js, React, Node and Prisma versions in local project.
39. Confirm Prisma 7 SQLite driver/adapter supported configuration.
40. Confirm local storage path and backup/reset workflow.
41. Confirm whether guest checkout/cart is required.
42. Confirm local file upload size/type rules.
43. Confirm whether real-time updates are required in local phase or polling is acceptable.

## Rule

If source code does not establish the answer, do not infer it from common marketplace patterns. Mark it `NEEDS_DECISION`, explain the implementation impact and continue only on independent work.
