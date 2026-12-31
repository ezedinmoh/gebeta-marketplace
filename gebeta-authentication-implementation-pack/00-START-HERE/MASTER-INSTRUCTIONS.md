# Master Instructions for the Coding Agent

You are implementing Gebeta's complete customer authentication workflow across Next.js and Flutter.

## Operating rules
1. Start with AUTH-00 audit only. Do not edit source code during AUTH-00.
2. Before each task, inspect the current working tree and identify the actual implementation. Do not assume the archived snapshot still matches.
3. Reuse existing routes, services, models, UI components, and conventions where sound.
4. Preserve existing UI/UX, layouts, wording, navigation intent, and unrelated functionality. Make only changes required for correct authentication.
5. Implement one phase at a time. Stop at every phase gate and wait for explicit user approval.
6. Report exact files changed, behavior implemented, tests run, test results, and unresolved issues.
7. Never claim real email delivery or OAuth works without evidence from a real controlled test.
8. Never expose secrets in source, logs, reports, screenshots, fixtures, or responses.

## Architecture invariants
- One Next.js backend is the sole authentication authority.
- Next.js website and Flutter app call the same versioned `/api/v1/auth/*` APIs.
- SQLite is the current shared development database and is accessed only by the backend.
- No direct SQLite access from Flutter or browser.
- Both clients share user records, verification state, password state, roles, and backend session policy.
- Web session transport may use secure HTTP-only cookies; mobile may use access/refresh tokens. These are transport differences, not separate account systems.
- Google identity is validated by the backend before a Gebeta session is issued.
- OTP purpose, expiry, attempt count, and consumption are enforced by the backend.
- Supabase migration is explicitly out of scope.

## Security invariants
- Hash passwords with the existing approved server-side password hashing implementation.
- Generate OTPs using a cryptographically secure random source; store only a secure hash.
- Never return OTP values from production APIs or log OTPs.
- Rate-limit login, registration-sensitive operations, OTP verification, resend, password recovery, and Google authentication.
- Refresh tokens must be stored hashed server-side, rotated, revocable, and protected against reuse.
- Flutter tokens must use platform-backed secure storage, not ordinary preferences.
- Never treat a local `isLoggedIn` flag or cached user object as proof of authentication.
- Do not silently ignore SMTP errors.
- Do not link accounts based only on an untrusted matching email.
- Do not reveal whether an email exists in password-recovery responses.

## Definition of done
A phase is complete only when its task reports, tests, evidence, and gate checklist are supplied. No phase is complete merely because code compiles.
