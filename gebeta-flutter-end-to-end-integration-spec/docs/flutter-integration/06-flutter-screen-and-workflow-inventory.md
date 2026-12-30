# 06 — Flutter Screen and Workflow Inventory

## 1. Preserve the actual Flutter application

Before implementing APIs, inventory existing screens and navigation from source. Do not use a generic assumed screen list as a reason to rebuild the app.

For every route/screen, record:
- Current route name and source file.
- Main widgets and reusable components.
- Current state source.
- User actions and validations.
- Existing model/repository/service.
- Mock or hardcoded data.
- API connection status.
- Loading/empty/error/offline behavior.
- Relevant Next.js customer route.
- Required backend endpoint/contract.
- Regression test.

## 2. Expected customer workflow coverage

Check whether current Flutter includes:
1. App launch, onboarding, guest/registered state.
2. Home and curated content.
3. Shop discovery and shop detail.
4. Categories, search, filtering, sorting.
5. Product detail and customization.
6. Favorites/following if present.
7. Cart and quantity/options.
8. Delivery address and serviceability.
9. Checkout and final quote.
10. Direct Payment instructions and receipt submission if supported.
11. Order confirmation, history, detail, and tracking.
12. Product/shop/delivery reviews as permitted.
13. Customer profile, addresses, password/account management.
14. Notifications and preferences.
15. Support/feedback.
16. Deep links and notification navigation.

## 3. Flutter integration architecture

Use the current app architecture if it is sound. If it already uses Riverpod, Bloc, Provider, GetX, or another state solution, do not replace it without justification.

Required boundaries:
- UI widgets render state and dispatch user intents.
- State/controller layer orchestrates workflow.
- Repository layer defines domain operations.
- API data source handles HTTP.
- DTO/model layer parses and validates responses.
- Secure session store handles tokens.
- Shared error mapping normalizes API failures.

No raw HTTP calls inside screen widgets. No direct database or Prisma access. No duplicate pricing/order/promotion rules in Dart.

## 4. API base URL environments

Support explicit configuration for:
- Local development on Android emulator.
- Physical Android device on the same network.
- Production HTTPS API.
- Optional test environment.

Do not hardcode `localhost` as the physical device's backend hostname. Do not commit private LAN IPs or production secrets. Ensure clear-text HTTP is limited to controlled development configuration; production uses HTTPS.

## 5. Screen parity

For each customer workflow, compare Next.js and Flutter behavior:
- Same eligibility and validation.
- Same server-calculated price.
- Same order/payment status.
- Same review visibility.
- Same promotion availability.
- Same shop/product availability.
- Same support/notification records.

Presentation may differ by platform conventions, but backend meaning and business outcomes must match.
