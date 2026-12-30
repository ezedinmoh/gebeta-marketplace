# Dependency Decisions

## Retained
- All `@radix-ui/*` primitives, `lucide-react`, `framer-motion`, `recharts`, `leaflet`, `sonner`, `vaul`, `cmdk`, `embla-carousel-react`, `input-otp`, `react-day-picker`, `react-resizable-panels`, `react-hook-form`, `@hookform/resolvers`, `zod`, `date-fns`, `clsx`, `tailwind-merge`, `class-variance-authority`, `tw-animate-css`.
- `@tanstack/react-query` (independent data-fetching/caching layer, still used across dashboard and storefront).
- `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`.

## Replaced
- `@tanstack/react-router`, `@tanstack/react-start`, `@tanstack/router-plugin` -> `next` (App Router) + lightweight internal `@/lib/navigation` adapter.
- `@tailwindcss/vite` -> `@tailwindcss/postcss` + `postcss`.

## Removed (Obsolete / Lovable / Vite / Bun)
- `@lovable.dev/vite-tanstack-config`
- `vite`, `@vitejs/plugin-react`, `vite-tsconfig-paths`, `nitro`
- `bun.lock`, `bunfig.toml` (standardized on `pnpm` + `pnpm-lock.yaml`).
