# Decisions to Confirm During AUTH-00 / AUTH-01

The agent must inspect the repository and propose decisions with evidence rather than silently guessing.

1. Registration response when user creation succeeds but SMTP delivery fails: return a clear delivery-pending/failure state and preserve a resend recovery path.
2. After email verification: require login or issue a session. Match existing product behavior and document it.
3. Google OAuth configuration: identify web client ID, Android client ID, SHA fingerprints, redirect URIs, authorized domains, and server audience validation requirements. Never print secrets.
4. Google account linking: require verified identity and explicit safe linking/reauthentication.
5. Token expiry and refresh policy: document existing backend values and propose changes only if necessary.
6. Device/session policy: define per-device sessions, logout-current-device, and whether global logout is needed.
7. OTP expiry, resend cooldown, and attempt limits: document current values and propose secure defaults.
8. Email provider reliability: Gmail SMTP is the current provider; do not replace it without approval.
9. Profile fields: determine whether phone number is required at registration or may be completed later.
10. Existing admin/seller roles: preserve existing authorization and role assignment; customer OAuth must not gain privileged roles.
