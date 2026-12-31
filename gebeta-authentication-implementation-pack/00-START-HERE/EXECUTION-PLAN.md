# Compact Execution Plan

## AUTH-00 — Repository audit and baseline
Audit-only. Map all Next.js and Flutter authentication pages, API routes, services, database models, environment variables, and tests. Reproduce the OTP issue where possible. Record the exact current behavior. No source edits.

**Gate:** User approves the audit and implementation decisions.

## AUTH-01 — Backend auth and email reliability
Repair/complete shared backend registration, OTP verification/resend, login/logout, session lookup/refresh, password recovery, SMTP delivery error handling, rate limiting, and tests. Add only necessary schema changes.

**Gate:** Backend tests pass; controlled real inbox receives OTP; failed SMTP is reported honestly.

## AUTH-02 — Next.js customer authentication integration
Connect existing website forms and navigation to real backend APIs. Fix resend, verification, login, logout, recovery, and Google entry points. Preserve UI.

**Gate:** Website flows pass against the real backend and shared SQLite database.

## AUTH-03 — Flutter authentication foundation
Replace local/demo authentication authority with shared API integration. Implement API client, DTOs, repository, centralized auth state, secure token storage, refresh coordination, session restoration, and logout.

**Gate:** Flutter can authenticate, restore, refresh, and revoke a backend session without local account authentication.

## AUTH-04 — Flutter complete journeys and Google OAuth
Connect registration, email verification, resend, login, forgot/reset password, and Google sign-in/sign-up. Implement secure account linking and backend-issued session handling. Preserve existing UI.

**Gate:** Flutter flows pass on a real Android device; Google flow passes with configured OAuth credentials.

## AUTH-05 — Cross-platform security and release verification
Run end-to-end tests across both clients, security/negative cases, session consistency, app restart, token expiry, network failures, and account state. Fix defects and provide final evidence.

**Gate:** All critical scenarios pass and user approves completion.
