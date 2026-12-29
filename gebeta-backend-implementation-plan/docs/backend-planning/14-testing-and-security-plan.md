

## Shared-client contract and integration testing

Test the same backend endpoints independently of the UI framework. Include contract tests for request/response schemas, authentication and authorization tests for mobile and web clients, cross-client consistency tests (write via one client/API flow and read via the other), token expiry/refresh/revocation tests, duplicate-submit/idempotency tests, and API compatibility tests. Do not treat a successful Next.js browser flow as proof that Flutter can integrate. Verify mobile-safe credential handling, rate limiting, CORS/CSRF policy for web, and secure upload authorization.
