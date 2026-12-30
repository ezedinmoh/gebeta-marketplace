# Gebeta Marketplace — Next.js App Router

Strict framework migration of the Gebeta Marketplace frontend from React + TanStack Start/Vite to **Next.js App Router**, preserving all existing UI, UX, routes, business logic, role workflows, animations, responsive behavior, and mock/local services.

## Stack
- **Framework:** Next.js 15 (App Router)
- **Language:** TypeScript 5.8
- **UI & Styling:** React 19, Tailwind CSS v4 (`@tailwindcss/postcss`), Radix UI, custom CSS design tokens
- **Motion:** Framer Motion
- **Data/State:** TanStack Query v5 + existing localStorage/mock services
- **Charts & Maps:** Recharts, Leaflet
- **Package Manager:** pnpm

## Getting Started

```bash
pnpm install
pnpm dev
```

## Scripts
- `pnpm dev` — Start Next.js development server
- `pnpm build` — Build production bundle
- `pnpm start` — Start production server
- `pnpm typecheck` — Run TypeScript type checking (`tsc --noEmit`)
- `pnpm lint` — Run ESLint
- `pnpm test` — Run Vitest test suite

## Current Backend Status
The application runs with **client-side local/mock services** preserved identically from the original React + TanStack application. No production database, Prisma schema, real authentication server, Cloudinary upload, Chapa payment processing, or live GPS backend is implemented yet.

See `docs/backend-integration-readiness.md` for future integration boundaries.
