# Task 12 — Flutter Secure Session Lifecycle

Use platform-backed secure storage for access and refresh tokens. Implement centralized auth state, `/auth/me`, session restoration, coordinated single-flight refresh, refresh-token rotation persistence, one safe retry for eligible requests, logout revocation, and clearing on refresh failure/revocation. Never store passwords or OTPs. Do not trust local `isLoggedIn` or cached account data. Preserve existing state-management conventions and avoid broad rewrites.
