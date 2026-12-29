# 06 — Security and Data Integrity Review

## Verified Risks in Current Codebase (`gebeta-nextjs/` & `gebeta-flutter/`)

1. **Plaintext passwords & hardcoded OTP (`Critical`):** `src/services/auth-service.ts` compares `account.password !== password`; `src/config.ts` hardcodes `VERIFICATION_CODE = "123456"`.
2. **Client-only sessions & RBAC (`Critical`):** Sessions are `{ userId }` in `localStorage`/`sessionStorage`; `src/services/dashboard/policy.ts` runs only in the browser.
3. **Unverified payments & oversized client receipts (`Critical`):** `updateChapaPayment` throws not connected; base64 receipts up to `7_000_000` chars live in `localStorage`.
4. **Mobile credential storage (`High`):** `gebeta-flutter/pubspec.yaml` lists `shared_preferences` with no encrypted storage package (`flutter_secure_storage`).

## Plan-Level Security & Integrity Gaps

| Severity | Issue | Recommended Mitigation |
|---|---|---|
| **Critical** | No specified password hashing (`argon2`/`scrypt`), CSRF protection (for cookie web sessions), or token rotation/revocation (for Flutter Bearer refresh tokens). | Define exact auth security contract in `14-testing-and-security-plan.md` before Phase 1. |
| **High** | No explicit DB transaction & locking specification for inventory, coupon redemptions, and payment state transitions. | Require atomic Prisma transactions + idempotency key persistence (`request_id`). |
| **Medium** | No file upload MIME/size/antivirus/authz download policy specified for bank transfer receipts. | Store receipts privately behind authenticated `StorageAdapter` routes, never public URLs. |
