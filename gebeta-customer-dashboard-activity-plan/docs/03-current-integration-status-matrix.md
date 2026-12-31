# 03 — Current Integration Status Matrix

Status is based on direct source inspection plus repository reports. It is not a runtime production verification.

| Feature | Next.js customer | Flutter customer | Backend/API evidence | Required work |
|---|---|---|---|---|
| Auth identity | API-backed auth service | API login/register methods exist; state still mixes local account storage | Auth endpoints/services reported implemented | Verify startup/session hydration and secure token use in Flutter |
| Dashboard profile header | `/auth/me` used through `getCurrentAccount`, placeholder fallback remains | Local account/placeholder view | Auth `me` exists | Build one authoritative profile query and remove misleading fallback |
| Total orders | Derived from client order list | Derived from local orders | Customer order list API exists | Server summary; parent checkout count, not seller child count |
| Total spent | Client `profileStats` calculation | Client `profileStats` calculation | Checkout/payment records exist | Server-authoritative totals, refunds and fees policy |
| Monthly spending | Client date filtering | Flutter helper/date filtering | Payment/order records | Server summary or authoritative paginated data |
| Rating | Derived from order checkout rating | Derived from local order rating | Review domain/API exists | Define rating meaning; connect actual customer reviews |
| Payment methods metric | Counts distinct methods on paid orders | Same derived approach | Payment method stored on checkout/payment | Do not present as saved payment instruments |
| Recent orders | API list can be called, but placeholder fallback remains | Local synchronous repository | Orders API exists | Flutter async repository + remove fake fallback |
| Order history | Next.js API-backed path exists with placeholder fallback | Local orders | `GET /orders` and detail APIs reported | Verify no placeholder result on empty/error |
| Spending transaction list | `placeholderTransactions(orders)` | Placeholder/demo transaction mapping | Payment read APIs exist | Build from real Payment/Refund records |
| Refund history | Placeholder transaction helper can generate refund entries | Demo placeholder orders include refund | Refund models/services/API exist | Customer refund read model and real statuses |
| Profile name | Local `updateAppData` | Local repository update | No verified profile PATCH endpoint in inspected route inventory | Add profile update API if absent |
| Phone update | Hardcoded code `123456`, local save | Local update | Auth OTP service exists but profile phone change flow not connected | Secure phone-change OTP workflow |
| Password change | API-backed call | API service method exists; UI flow needs verification | Auth change-password exists | Wire Flutter UI to API and test session rotation/revocation |
| Cover/avatar | Local data URI/local store | Local store/image selection | No profile media endpoint verified | Secure upload + persisted media reference |
| Privacy prefs | Local account object | Local app storage | No preference endpoint verified | Persist shared server preferences |
| Notification prefs | Local account object | Local app storage | Notification APIs exist, preference API not verified | Separate delivery preferences from inbox |
| Notifications inbox | UI route exists | API list/read methods exist | Notification list/read endpoints exist | Wire both clients and emit events consistently |
| Support tickets | UI exists; source reports local support flow | UI exists; API create method exists | Support ticket service/routes exist | List/detail/reply customer integration |
| Feedback | Local feedback storage | Local state/repository | No verified feedback endpoint | Decide if feedback becomes support ticket or dedicated record |
| Addresses | Checkout collects one delivery address | Checkout collects address | No address-book customer route/model confirmed | Audit; implement only if approved/current UI expects it |
| Favorites/followed shops/coupons | Local shopping state | Local shopping state | Promotion endpoints exist; no favorites API verified | Shared persistence only if these are customer-facing requirements |
| Cart | Client-local | Client-local | Checkout quote/order endpoints | Keep cart local if intentional; validate server quote on checkout |
| Promotion discovery | Some local coupon claiming; backend promotion APIs | Local coupon state; API redemption method exists | Promotion list/redeem/admin APIs | Customer-visible list/eligibility/application state |
| Product/shop reviews | UI and API pieces exist; mixed/local behavior | API methods exist; UI call sites need verification | Review submit/list/moderation | Verify submission, eligibility, list and moderation visibility |
| Delivery tracking | Next.js API tracking path exists but old local stage mutations/fallbacks remain | Local/demo stage data | Tracking/delivery endpoints exist | Server-driven status and explicit refresh/realtime policy |

## Critical classification rule

A feature is `FULLY_INTEGRATED` only if the UI invokes the API, the backend persists the mutation or returns authoritative records, authorization is correct, empty/error responses do not silently show demo data, and both clients display the same result.
