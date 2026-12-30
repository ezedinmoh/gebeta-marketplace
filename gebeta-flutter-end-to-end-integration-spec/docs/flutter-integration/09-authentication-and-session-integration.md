# 09 — Authentication and Session Integration

## 1. One identity

A customer account created on Next.js must work in Flutter, and a customer account created in Flutter must work on Next.js. Both clients access the same account and session rules.

## 2. Verify and reuse current auth APIs

Audit actual implementations for:
- Registration.
- Email verification and resend.
- Login/logout.
- Current-user/session endpoint.
- Forgot password.
- Reset password.
- Change password.
- Refresh token/session renewal.
- Session revocation.
- Account status/suspension handling.

Do not duplicate endpoints already implemented and verified.

## 3. Mobile token handling

- Use platform secure storage for refresh/session credentials.
- Never store passwords or raw OTPs persistently.
- Never store tokens in ordinary preferences or logs.
- Attach bearer credentials only to trusted HTTPS API requests.
- Implement refresh rotation and revocation according to actual backend contract.
- Prevent concurrent refresh races.
- On refresh failure, clear credentials and return to the correct unauthenticated state.
- Handle expired/revoked sessions and account status changes.

## 4. Web compatibility

Web continues using its existing secure cookie/session transport if verified. Flutter uses the backend's supported mobile bearer/session flow. Transport differs; identity and authorization do not.

## 5. Recovery UX

The server must perform authoritative OTP/token validation and password reset. If a client step only captures a code and final reset validates it, do not display a misleading claim that verification has already succeeded.

## 6. Acceptance scenarios

- Register and verify on web; login on Flutter.
- Register and verify on Flutter; login on web.
- Change password on one client; old credentials fail on both.
- Reset password revokes sessions according to policy.
- Logout and revocation are respected across clients.
- Suspended/blocked account behavior is consistent.
- A customer cannot access another customer's profile, address, order, or payment by changing IDs.
