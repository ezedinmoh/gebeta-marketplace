# Gebeta Authentication Implementation Pack

A compact, repository-specific implementation package for completing Gebeta authentication across the Next.js customer website and Flutter customer app.

## Scope
One shared Next.js backend and one shared user/session system. Both clients use the same authentication APIs and authoritative SQLite database during current development. Supabase PostgreSQL migration is out of scope.

## Package size
- 6 controlled phases
- 18 focused task specifications
- One master agent instruction
- Shared architecture, API contract, Flutter implementation guide, test matrix, and reporting templates

## Execution
1. Give the coding agent the current Gebeta repository and this package.
2. Read `00-START-HERE/MASTER-INSTRUCTIONS.md`.
3. Execute **AUTH-00 only** first.
4. Submit the audit report and wait for approval.
5. Continue one phase at a time. Do not start the next phase until the previous gate is approved.

## Non-negotiable
- Preserve existing Next.js and Flutter authentication UI/UX.
- No unrelated refactors.
- No mock or fake authentication, OTP, email delivery, Google sign-in, or sessions.
- Never silently swallow SMTP delivery errors.
- Flutter must not authenticate against local account records or access SQLite directly.
- Never expose OTPs, passwords, access tokens, refresh tokens, SMTP credentials, or Google client secrets in logs or client responses.
- Backend is authoritative for account state, email verification, sessions, authorization, and token revocation.
- Do not migrate SQLite to Supabase during this work.
- Reuse and repair existing backend routes/services where appropriate; do not create a parallel auth system.

## Current known findings to verify against the working tree
- Next.js verification page `src/components/auth-pages.tsx` has a resend handler that only restarts a countdown and displays a message; it does not call the resend API.
- Registration in `src/server/auth/auth-service.ts` catches and ignores email-send failures.
- A backend resend-verification endpoint exists in the archived snapshot.
- The Google callback page exists, but a real Google OAuth provider flow was not found in the archived snapshot.
- Flutter local/demo authentication exists in `lib/core/state/gebeta_state.dart`, `lib/core/services/gebeta_repository.dart`, and related storage/auth screens.
- The archive is a baseline only. Re-verify all findings in the current working tree before changing code.
