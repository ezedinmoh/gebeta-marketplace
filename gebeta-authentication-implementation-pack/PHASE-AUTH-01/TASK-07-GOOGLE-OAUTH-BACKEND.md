# Task 07 — Google OAuth Backend

Implement backend validation and session issuance for Google credentials. Validate signature, issuer, audience, expiry, and subject using a supported server-side library/provider flow. Store stable provider subject mapping, not email as identity key. Add/link accounts only under a documented safe policy; never auto-link an unverified password account solely by matching email. Enforce account status and existing Gebeta roles.

Document required Google Cloud configuration for web and Android. Do not expose client secrets. Add tests for invalid audience, expired token, cancelled/missing credential, duplicate identity, safe linking, and suspended account.
