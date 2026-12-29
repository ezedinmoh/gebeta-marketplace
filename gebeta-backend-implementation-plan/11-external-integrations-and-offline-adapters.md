# 11 — External Integrations and Offline Adapters

## Objective

Make local development possible without external services while preserving clear production integration boundaries.

## Integration matrix

| Capability | Local/offline adapter | Production adapter |
|---|---|---|
| Database | SQLite + Prisma | Neon PostgreSQL + Prisma |
| Images/files | Local filesystem adapter | Cloudinary or approved object storage |
| Payment | Deterministic simulator | Chapa and approved providers |
| Manual transfer | Local receipt storage/review | Actual bank/mobile transfer workflow |
| Email | Local capture/log | Configured email provider |
| Verification | Local-only test adapter | Secure email/SMS provider |
| GPS | Explicit simulator/test coordinates | Device GPS and server updates |
| Maps/geocoding | Fixtures/cache or optional online adapter | Selected map provider |
| Notifications | Database-backed in-app notifications | Push/email/SMS provider |
| Real-time | Polling or local event simulation | WebSocket/realtime service |

## Adapter design

Define interfaces at the domain boundary, for example:
- `PaymentGateway`
- `FileStorage`
- `EmailSender`
- `NotificationSender`
- `LocationProvider`
- `RealtimePublisher`

Use environment-based adapter selection with strict validation. Never let client requests select arbitrary privileged adapters.

## SQLite requirements

- Keep the SQLite database file outside public/static directories.
- Exclude database files and generated artifacts from Git.
- Use Prisma migrations and deterministic seed data.
- Use a single server-only Prisma client instance.
- Confirm Prisma 7's compatible SQLite driver/adapter configuration before installing or writing code.
- Use transaction boundaries and constraints.
- Document SQLite concurrency limitations.
- Keep SQL/provider-specific behavior behind repositories.
- Test a representative migration path to PostgreSQL.

SQLite is suitable for local development, but a local file is not automatically suitable for multi-instance or ephemeral production deployment.

## Local simulation safety

- A simulated payment must be visibly identified as simulated.
- Never mark an order paid based solely on a browser callback.
- A simulated email must not be described as delivered.
- Simulated GPS must not be represented as actual device tracking.
- Simulated delivery completion must not be treated as a real courier confirmation.
- Test adapters must be disabled or unavailable in production.
- Use deterministic fixtures and resettable test data.

## Secrets and configuration

- Never commit real credentials.
- Provide `.env.example` with placeholders only.
- Validate required environment variables at startup.
- Keep provider secrets server-only.
- Do not expose integration credentials in API responses, logs or client bundles.


## Shared backend and mobile-facing adapters

External integrations must be owned by the shared backend, not independently implemented in Next.js and Flutter. Evaluate push notification provider/device-token registration, deep-link payloads, authenticated uploads, location ingestion, and realtime delivery updates. Flutter may cache data locally for resilience, but server records and domain decisions remain authoritative. Define adapter interfaces so local/offline development can use simulators while production providers can be introduced without changing domain logic.
