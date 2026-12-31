# Authentication Release Checklist

- [ ] Both clients use the same backend auth APIs.
- [ ] Backend remains sole authority for user and session state.
- [ ] Real SMTP delivery tested for verification and password reset.
- [ ] Resend calls backend and handles cooldown/errors accurately.
- [ ] OTPs are hashed, purpose-bound, expiring, attempt-limited and single-use.
- [ ] Registration failure/retry behavior is correct.
- [ ] Next.js login, logout, recovery and session restore pass.
- [ ] Flutter login, logout, recovery and session restore pass on physical device.
- [ ] Flutter token storage is platform-secure.
- [ ] Refresh rotation and revocation pass.
- [ ] Google sign-in/sign-up passes on web and Android.
- [ ] Account linking is secure.
- [ ] No local demo auth can grant production access.
- [ ] No secrets/OTPs/tokens appear in logs or client responses.
- [ ] Cross-platform account tests pass.
- [ ] Final report and evidence delivered.
- [ ] User approval received.
