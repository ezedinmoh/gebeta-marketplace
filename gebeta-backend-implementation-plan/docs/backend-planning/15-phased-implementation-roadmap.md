

## Cross-cutting requirement for every phase

Every phase must preserve the single-backend architecture for both Next.js and Flutter. Each domain capability must expose shared application services and documented API contracts; each phase must identify Next.js and Flutter consumers, test contract compatibility, and avoid client-specific duplication of business rules. Phase 0 must assess Flutter integration readiness or explicitly record that Flutter source was unavailable. Do not defer API-first architecture until after the Next.js backend is built.
