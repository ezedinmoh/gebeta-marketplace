# 13 — Flutter Customer Integration

## Existing architecture to preserve

- `lib/app/router.dart`
- `lib/features/profile/profile_screens.dart`
- `lib/core/state/gebeta_state.dart`
- `lib/core/services/gebeta_repository.dart`
- `lib/core/api/gebeta_api_service.dart`
- `lib/core/api/api_client.dart`
- `lib/core/storage/secure_token_store.dart`
- `lib/core/utils/commerce.dart`

Flutter already contains an API client/service and secure token store. The API service includes auth, catalog, order list/detail/cancel/track, receipt/refund, reviews, promotions/campaigns/banners, support ticket creation and notification list/read methods.

## Main gap

`GebetaOrdersState.orders` is a synchronous getter over `_repo.visibleOrders()`. Profile screen calculates stats from that local/demo list. Profile mutations call local repository functions. API methods exist, but these screens/state paths do not yet consistently use them.

## Required work

1. Add async dashboard/profile repositories using existing API client.
2. Add typed DTOs for dashboard summary, profile, payment/refund transaction, review, support ticket and preferences.
3. Replace synchronous local orders as the profile dashboard source with server data.
4. Add explicit loading/error/empty/refresh states.
5. Use `/auth/me` on app resume/session restore and refresh the customer account model.
6. Connect profile name/phone verification/avatar/cover/preferences to real endpoints.
7. Connect spending and transaction history to server payment/refund records.
8. Connect notification inbox and support ticket list/detail/reply.
9. Reuse order/payment endpoints for operation status and recent activity.
10. Keep cart local only if intended; server quote remains authoritative.
11. Remove demo placeholders from signed-in customer views. Guest demo presentation must be clearly separate.
12. Clear user-scoped cached records on logout/account switch.

Do not put HTTP calls inside widgets. Keep the existing Provider/ChangeNotifier pattern unless source audit proves another current state pattern is used.
