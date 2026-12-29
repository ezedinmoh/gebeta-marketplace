

## Mandatory Next.js + Flutter shared API requirement

The API layer is the single integration boundary for both the Next.js customer website and Flutter mobile application. Define transport-independent application services behind the API. Next.js Route Handlers must remain thin adapters and Flutter must call the same documented endpoints. Do not create Flutter-specific duplicate business endpoints unless a genuinely different transport capability is required and the shared domain operation remains the same.

Plan a versioned REST/JSON contract and an OpenAPI specification (or justify an equivalent). Include stable DTOs, standard error envelopes, pagination, auth/token lifecycle, upload flows, idempotency, rate limiting, and backward compatibility. Mark each endpoint's client consumers (Next.js, Flutter, or both).
