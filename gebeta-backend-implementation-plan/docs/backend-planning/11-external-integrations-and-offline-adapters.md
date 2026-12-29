

## Shared backend and mobile-facing adapters

External integrations must be owned by the shared backend, not independently implemented in Next.js and Flutter. Evaluate push notification provider/device-token registration, deep-link payloads, authenticated uploads, location ingestion, and realtime delivery updates. Flutter may cache data locally for resilience, but server records and domain decisions remain authoritative. Define adapter interfaces so local/offline development can use simulators while production providers can be introduced without changing domain logic.
