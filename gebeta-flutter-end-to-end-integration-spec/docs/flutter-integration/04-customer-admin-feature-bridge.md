# 04 — Customer ↔ Admin Feature Bridge Matrix

This is the mandatory bridge between every role's Admin workflow and customer functionality. Expand it using the current source audit; do not assume the examples are the only features.

| Admin capability | Customer-side capability required | Shared source of truth | Admin remains responsible for |
|---|---|---|---|
| Business approval/suspension | Discover only eligible public businesses; show safe unavailable state | Business status | Review, approve, suspend, audit |
| Business profile/branch management | View shop, branches, hours, address, contact, serviceability | Business/Branch | Edit and manage business |
| Product/category management | Browse/search/filter/view products and options | Product/Category | Create, edit, publish, archive |
| Inventory management | Display availability; block unavailable checkout | Inventory | Adjust stock and audit movement |
| Product pricing/discounts | Show valid price/discount; recalculate at checkout | Product price + promotion rules | Configure seller catalog pricing |
| Shop ratings/reviews | View shop reviews/aggregate; submit eligible shop review | Review | Moderate/respond within scope |
| Product ratings/reviews | View product reviews; submit eligible review | Review | Moderate/respond within scope |
| Delivery/rider reviews if supported | Customer feedback after eligible delivery | Review | Moderate and manage |
| Platform review management | Customer-facing platform feedback if policy supports it | Review | Moderate |
| Business promotion requests | See approved active business offers and eligibility | Promotion | Request/manage/approve |
| Platform promotions/coupons | Discover and apply eligible offers | Promotion/Coupon | Create, approve, publish, monitor |
| Campaigns/banners/home sections | Customer home/deals content | Campaign/Banner/HomeSection | Compose, schedule, publish |
| Orders | Place, inspect, track, cancel where allowed | Order | Process seller orders and oversee |
| Receipt/payment review | Upload receipt, see pending/approved/rejected outcome | Payment/Receipt | Verify/reject/reconcile |
| Refund management | Request refund and see outcome where policy allows | Refund | Decide/execute refund |
| Delivery assignment | See assigned partner and tracking progress | Delivery/Assignment | Assign/reassign/resolve |
| Delivery issue management | Report issue and follow resolution | DeliveryIssue/Support | Investigate/resolve |
| Notification broadcasts | Receive targeted published notifications | Notification | Compose/target/send |
| Support ticket management | Create ticket and read public replies | SupportTicket/Message | Respond and manage queues |
| Customer restrictions | Receive safe access outcome and support path | Account status | Restrict/unrestrict and audit |
| Delivery zones/fees | Enter address and see serviceability/fee | DeliveryZone/FeePolicy | Configure zones and fees |
| Payment account/config | See available approved payment instructions | Payment configuration | Manage confidential account settings |
| Analytics/reports | No customer counterpart for internal analytics | Aggregated domain data | Internal reporting |
| RBAC/team/settings | No customer counterpart | RBAC/Settings | Internal governance |

## Required rule

Do not merely copy Admin forms into Flutter. Convert each customer-impacting Admin capability into the correct customer experience:
- Customer read surface.
- Customer-owned action if applicable.
- Server-side eligibility and validation.
- Customer-visible state/feedback.
- Notification/event where relevant.
- Admin management and moderation path.

## Internal-only classification

A feature may remain Admin-only only when it is genuinely operational, governance, financial-control, security, or internal reporting functionality. Record the reason and permission boundary in the matrix. Do not remove it from Admin.
