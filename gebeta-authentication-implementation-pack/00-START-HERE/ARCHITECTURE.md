# Authentication Architecture

```text
Next.js customer website ─┐
                          ├── Shared Next.js /api/v1/auth/* backend
Flutter customer app ─────┘                 │
                                            ├── Auth services
                                            ├── OTP + email service (Google SMTP)
                                            ├── Google identity validation
                                            ├── Session + refresh-token manager
                                            └── Shared SQLite database
```

## Responsibilities
### Backend
Authoritative validation and persistence for users, password hashes, email verification, OTPs, OAuth identities, sessions, refresh tokens, account status, and authorization.

### Next.js website
Uses backend APIs and the existing web session transport. Browser state is presentation/cache only.

### Flutter
Uses the same APIs. Securely stores only the mobile token pair and minimal non-sensitive session metadata. It must call `/auth/me` to establish the current account state.

## Mobile session lifecycle
1. Login or Google authentication returns backend-issued access and refresh tokens.
2. Store tokens in Android Keystore-backed secure storage through a maintained Flutter secure-storage package.
3. On launch, call `/auth/me` when an access token is available.
4. On access-token expiry, perform one coordinated refresh operation.
5. Persist rotated tokens before retrying eligible requests.
6. If refresh fails or session is revoked, clear credentials and transition to unauthenticated.
7. Logout revokes the server-side refresh/session record and clears local tokens.

Prevent concurrent refresh storms. Retry a failed request at most once. Do not automatically retry non-idempotent requests unless idempotency is supported.

## Google OAuth
Use native Google sign-in on Flutter and the appropriate web Google OAuth flow on Next.js. The backend validates the Google credential (issuer, audience, signature, expiry, and subject) and maps the provider subject to a Gebeta user identity. The backend issues the normal Gebeta session. Do not trust client-decoded profile fields.

Account linking requires a secure policy and verified ownership/reauthentication; never link solely by matching an email string.

## Data model review
Audit existing `User`, `Session`, `RefreshToken`, `VerificationToken`, `Role`, and `UserRole` before changes. Add a provider identity model only if needed. OTP records must distinguish verification and password-reset purposes and support expiry, attempts, consumption, and invalidation. Refresh tokens must be hashed and rotated.
