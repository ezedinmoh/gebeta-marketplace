# Appendix — Expanded Admin-to-Customer Mapping Checklist

Use this checklist during Phase 0. Add rows for every real action found in source.

| Domain | Admin role(s) | Admin action | Customer read surface | Customer action | Backend record | Customer impact | Keep Admin control? |
|---|---|---|---|---|---|---|---|
| Business | Super Admin/Manager | Approve or suspend business | Shop listing/detail | Browse eligible shop | Business | Visibility/purchase access | Yes |
| Branch | Business Owner/Manager | Edit branch/hours | Shop detail | Select/view branch | Branch/Hours | Availability | Yes |
| Catalog | Business Owner/Manager | Create/edit/publish product | Product listing/detail | Browse/add to cart | Product | Product content | Yes |
| Inventory | Business Owner/Manager | Adjust stock | Product detail/cart | Purchase if available | Inventory | Purchase eligibility | Yes |
| Reviews | Super Admin/Manager | Moderate product review | Product review section | Submit/read review | Review | Public review visibility | Yes |
| Reviews | Super Admin/Business Owner | Moderate/respond to shop review | Shop review section | Submit/read review | Review | Shop trust/rating | Yes |
| Promotions | Super Admin | Create/approve platform offer | Deals/home/checkout | Discover/apply | Promotion/Coupon | Price/discount | Yes |
| Promotions | Business Owner | Create/request shop offer | Shop/product/deals | Discover/apply | Promotion | Price/discount | Yes |
| Marketing | Super Admin/Manager | Publish banner/campaign | Customer home | Open campaign | Campaign/Banner | Discovery | Yes |
| Orders | Business Owner/Manager | Accept/prepare/ready | Order detail/tracking | Place/view order | SellerOrder/OrderEvent | Fulfillment | Yes |
| Payment | Super Admin/authorized finance | Verify/reject receipt | Payment/order details | Submit receipt/view result | Payment/Receipt | Paid/unpaid state | Yes |
| Refund | Super Admin/authorized finance | Approve/process refund | Transaction/order | Request/view refund | Refund | Money returned | Yes |
| Delivery | Super Admin/Manager | Assign/reassign partner | Tracking | Track delivery | DeliveryAssignment | Delivery progress | Yes |
| Delivery | Delivery Partner | Update delivery status/location | Tracking | View progress | DeliveryEvent/Location | ETA/progress | Yes |
| Notification | Super Admin/Manager | Publish broadcast | Notification inbox | Read/manage preferences | Notification | Customer communication | Yes |
| Support | Manager/authorized staff | Respond/close ticket | Support center | Create/reply | Ticket/Message | Support outcome | Yes |
| Account | Super Admin/Manager | Restrict/unrestrict | Login/account state | Recover/contact support | AccountStatus | Account access | Yes |
| Finance | Super Admin | Manage settlement/commission | No public financial admin surface | No direct customer action | Settlement/Commission | May indirectly affect seller ops | Yes, internal |
| Governance | Super Admin | Manage roles/permissions | None | None | Role/Permission | Access control only | Yes, internal |
| Operations | Super Admin | Manage integrations/incidents | None, except service status if intentionally public | None | Integration/Incident | Operational reliability | Yes, internal |

Do not use this appendix as proof that all listed functions exist. Verify every row against the current source.
