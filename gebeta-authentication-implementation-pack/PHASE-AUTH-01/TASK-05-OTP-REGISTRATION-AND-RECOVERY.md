# Task 05 — Registration, OTP, Verification and Password Recovery

Repair registration and email verification lifecycle. OTPs must be cryptographically generated, hashed at rest, purpose-bound, expiring, attempt-limited, single-use, and invalidated on replacement. Implement real resend behavior and backend cooldown. Ensure existing unverified users can recover without duplicate accounts.

Repair forgot/reset/change-password flows. Recovery responses must not reveal account existence. Password reset must revoke existing sessions/refresh tokens. Never return OTPs in production. Do not swallow email errors or claim delivery when it failed. Add tests for invalid, expired, reused, wrong-purpose, rate-limited, and SMTP-failure cases.
