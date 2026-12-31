# 07 — Profile and Account Management

## Existing screens and fields

- Profile overview.
- Profile management.
- Change name.
- Change phone.
- Change password.
- Cover/avatar image.
- Privacy & Security.
- Notification preferences.
- Logout.
- Export account data.
- Delete account.

## Direct source findings

Next.js `auth-service.ts`:
- `getCurrentAccount`, login, register, logout, recovery and password change call the real auth API.
- `updateProfile` writes to `updateAppData` local storage.
- `updatePhone` uses the local hardcoded verification code and updates local data.
- `updateCover` writes local data URI/profile image to local storage.
- `updatePreferences` writes local account preferences.
- `submitFeedback` writes a per-user local storage key.
- `deleteAccount` compares the local account password; API-backed accounts map password to an empty string, so deletion is broken for real accounts.
- `exportAccountData` reads local orders and feedback, not a complete server export.

Flutter profile screens call synchronous local repository methods for name/phone/cover/preferences/password and use local app storage. API methods for auth exist but do not make profile mutations server-backed.

## Required server-backed profile operations

- Fetch current profile from `/auth/me` or a dedicated profile endpoint.
- Update allowed profile fields through a validated authenticated endpoint.
- Email change only through verified email-change workflow.
- Phone change through server OTP challenge/verification, not a static code.
- Profile image/avatar/cover upload through secure media service and persisted asset reference.
- Persist privacy and notification preferences.
- Password change via existing auth endpoint.
- Account export generated from authoritative customer records.
- Account deletion/deactivation through server workflow with password re-authentication, session revocation, retention/legal policy and audit log.

Never allow client mutation of role, verification state, account status, IDs, or staff metadata.
