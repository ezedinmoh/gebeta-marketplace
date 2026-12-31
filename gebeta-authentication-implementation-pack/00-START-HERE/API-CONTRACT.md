# Shared Authentication API Contract

This is the target contract checklist, not permission to duplicate existing endpoints. Inspect the current implementation first and preserve established response envelopes where possible.

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/v1/auth/register` | POST | Create unverified customer and initiate verification |
| `/api/v1/auth/verify-email` | POST | Verify email OTP |
| `/api/v1/auth/resend-verification` | POST | Issue and send replacement OTP |
| `/api/v1/auth/login` | POST | Email/password authentication |
| `/api/v1/auth/logout` | POST | Revoke current session |
| `/api/v1/auth/me` | GET | Return current authenticated user |
| `/api/v1/auth/refresh` | POST | Rotate mobile refresh token |
| `/api/v1/auth/forgot-password` | POST | Request recovery OTP |
| `/api/v1/auth/reset-password` | POST | Verify recovery OTP and change password |
| `/api/v1/auth/change-password` | POST | Change password for authenticated user |
| `/api/v1/auth/google` | POST | Validate Google credential and issue Gebeta session |
| `/api/v1/auth/google/link` | POST | Securely link Google identity if supported |
| `/api/v1/auth/google/unlink` | DELETE | Unlink identity subject to safe recovery requirements |

## Contract requirements
- Use the existing response envelope and error conventions.
- Return stable machine-readable error codes.
- Distinguish invalid credentials, unverified email, suspended account, rate limit, expired/invalid OTP, SMTP failure, and network/server failure.
- Do not reveal account existence in recovery responses.
- Never return OTPs or secrets in production.
- Web and mobile must share account/business validation. `clientType` may select session transport only.
- Registration must not claim email was delivered when SMTP failed.
- Define how an account remains recoverable after registration succeeds but email delivery fails.
- Resend must invalidate previous active OTPs and enforce backend cooldown.
- OTP purpose must prevent using a verification code as a password-reset code.
- Mobile login/Google login must return the existing backend's agreed token DTO; web must use secure HTTP-only cookies.
- Confirm exact payloads and status codes in an API specification before client implementation.
