# Flutter Implementation Guide

## Repository areas to inspect first
- `lib/app/router.dart`
- `lib/core/config/app_config.dart`
- `lib/core/models/models.dart`
- `lib/core/services/gebeta_repository.dart`
- `lib/core/state/gebeta_state.dart`
- `lib/core/storage/app_storage.dart`
- `lib/features/auth/` including auth screens and shared widgets

Adapt to existing architecture; do not perform a broad folder migration solely to match this document.

## Required responsibilities
- API client: base URL, JSON, timeouts, error parsing, auth headers.
- Auth API service: calls shared backend endpoints only.
- Auth repository: typed operations for screens/state.
- Auth state: initializing, unauthenticated, awaiting verification, authenticating, authenticated, refreshing, recovering, error.
- Secure storage: access and refresh tokens only, using platform-backed storage.
- Session manager: `/auth/me`, refresh rotation, coordinated refresh, logout.
- Google service: native sign-in and credential handoff to backend.
- Auth gate/router: route according to backend-confirmed state.

## Remove from production auth path
- Local email/password comparison.
- Local creation of authoritative customer accounts.
- Local OTP generation or verification.
- Local `isLoggedIn` as authentication authority.
- Plaintext password persistence.
- Demo account fallback that allows access when backend is unavailable.

## Flutter UX behavior
Preserve the current UI. Add accurate loading, disabled, retry, and error states. A network failure is not an invalid password. A resend success message appears only after backend acceptance. A session is not considered authenticated until backend confirmation. Handle app termination/relaunch during verification and session refresh.

## Device testing
Test on a physical Android device using the actual configured backend URL. Confirm emulator-only localhost assumptions are not used. Test API connectivity, Google OAuth redirect/configuration, app restart, secure token persistence, and expired refresh token.
