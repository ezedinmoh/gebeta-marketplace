# 06 — Backend and Data Validation

- Shared backend architecture preserved across Next.js dashboards, storefront, and Flutter mobile app.
- Neon PostgreSQL is configured (`provider = "postgresql"`, 150 total products across 6 active sellers, `Asset` + `ProductImage` tables synced).
- Centralized Cloudinary upload endpoints (`/api/uploads`, `/api/uploads/multiple`, `/api/assets/[id]`) enforce role checks server-side.
