# SQLite3 → Neon / Supabase PostgreSQL Migration Guide

Gebeta's Prisma schema (`gebeta-nextjs/prisma/schema.prisma`) is **already PostgreSQL-portable**:
- Uses `String @id @default(cuid())` IDs
- Uses standard `DateTime`, `Int`, `Boolean`, `String` fields
- Contains zero `@db.*` vendor locks or SQLite-only enums

## Steps to Cut Over to Neon or Supabase

1. Provision a PostgreSQL database on **Neon** or **Supabase** and copy its connection string (`DATABASE_URL`).
2. In `gebeta-nextjs/prisma/schema.prisma`, change:
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```
3. Set `DATABASE_URL` in your production environment (never commit secrets).
4. Generate client, push/migrate schema, and seed baseline roles & users:
   ```bash
   cd gebeta-nextjs
   pnpm exec prisma generate
   pnpm exec prisma db push
   pnpm exec tsx prisma/seed.ts
   ```
5. Verify health and run backend tests:
   ```bash
   curl http://localhost:3000/api/v1/health
   pnpm exec vitest run src/server/
   ```
6. For Flutter, override `--dart-define=API_BASE_URL=https://your-production-domain/api/v1` at build time.
