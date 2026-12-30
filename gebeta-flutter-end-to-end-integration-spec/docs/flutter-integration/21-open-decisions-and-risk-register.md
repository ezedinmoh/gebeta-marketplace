# 21 — Open Decisions and Risk Register

The coding agent must inspect the source and fill this register. Do not silently resolve these.

| Topic | Decision required | Why it matters |
|---|---|---|
| Review eligibility | Purchase/delivery requirement and timing | Prevents fake/ineligible reviews |
| Duplicate reviews | One per product/order/shop or another rule | Data integrity and UX |
| Review edit/delete | Allowed window and moderation effects | Customer rights and audit |
| Shop vs branch reviews | Separate targets or aggregate model | Accurate ratings |
| Delivery partner reviews | Whether customer-facing and when eligible | Role scope |
| Platform reviews | Public rating vs private feedback | Customer privacy |
| Promotion stacking | Which offers can combine | Final checkout total |
| Promotion funding | Platform/business/shared attribution | Seller finance and reporting |
| Seller promotion approval | Which promotions require Super Admin approval | Publication workflow |
| Coupon usage | Per account/order/branch/product limits | Abuse prevention |
| Guest cart | Persistence and merge behavior | Customer continuity |
| Stock reservation | When inventory is reserved/released | Overselling |
| Multi-seller delivery | One rider or multiple assignments | Tracking and delivery workflow |
| Parent order status | Aggregation rules across seller child orders | Correct completion state |
| Cancellation | Whole order vs partial seller cancellation | Payment and inventory |
| Refund policy | Full/partial, timing, approval | Finance |
| Direct Payment details | Exact instrument and receipt requirements | Customer payment UX |
| Seller payment visibility | Exact per-seller breakdown | Privacy and finance |
| Service fee | Applicability and presentation | Transparent pricing |
| Delivery fee | Zones, distance, free-delivery conditions | Quote accuracy |
| Notification channels | In-app/push/email/SMS | Infrastructure scope |
| Support access | Which roles can see/respond | Customer privacy |
| Location retention | GPS precision and retention | Privacy and compliance |
| Offline writes | Which actions may be queued | Duplicate/false confirmation risk |

## Risk register

- **Duplicate backend logic:** Flutter implements rules independently. Mitigation: server-authoritative domain services.
- **False completion claims:** UI reports success before server confirms. Mitigation: explicit pending/success/error states.
- **Cross-role data leakage:** role checks only in UI. Mitigation: server permission and ownership tests.
- **Stale audit assumptions:** old archive findings treated as current. Mitigation: current repository evidence.
- **Payment ambiguity:** inventing payment provider behavior. Mitigation: Direct Payment only; inspect actual workflow.
- **Promotion price mismatch:** client computes totals. Mitigation: server quote and checkout revalidation.
- **Review mismatch:** Admin and customer use separate stores. Mitigation: unified review domain.
- **SQLite deployment assumptions:** local file used in unsupported hosting topology. Mitigation: production DB readiness plan.
- **UI regression:** backend integration causes redesign. Mitigation: screenshot/workflow regression checks.
