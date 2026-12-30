# Source Audit — Gebeta Marketplace

- **Original project:** `/home/ezedinmoh/Projects/Web-Projects/gebeta-market`
- **Source commit audited:** `574e8b1692285dda6bd94e557cb245460a3a0cc8` (`main` === `origin/main`)
- **Original stack:** React 19.2, TanStack Start 1.168, TanStack Router 1.170, TanStack Query 5.101, Vite 8.1, Tailwind CSS v4, `@lovable.dev/vite-tanstack-config`, Nitro (Vercel preset), Framer Motion 15, Leaflet, Recharts, Radix UI.
- **Rendering mode:** `ssr: false` in `src/routes/__root.tsx` (client-side SPA backed by `localStorage` mock services).
- **Routes discovered:** 108 route files (excluding `__root.tsx` and `README.md`):
  - **Customer & Storefront:** `/`, `/menu`, `/shops`, `/shop/[id]`, `/product/[id]`, `/product/[id]/customize`, `/cart`, `/checkout`, `/orders`, `/orders/[id]`, `/orders/[id]/live`, `/order-placed/[id]`, `/track`, `/delivery`, `/sell`, `/seller`, `/privacy`, `/terms`, `/welcome`
  - **Auth & Onboarding:** `/login`, `/create-account`, `/account-created`, `/forgot-password`, `/reset-password`, `/verify-email`, `/auth/callback`
  - **Profile:** `/profile`, `/profile/manage`, `/profile/manage/cover`, `/profile/manage/name`, `/profile/manage/notifications`, `/profile/manage/password`, `/profile/manage/phone`, `/profile/manage/privacy`, `/profile/orders`, `/profile/spending`, `/profile/support`, `/profile/transactions`, `/profile/feedback`
  - **Dashboard (Super Admin, Manager, Business Owner, Delivery Partner):** `/dashboard` and all nested sub-routes (`businesses`, `catalog`, `customers`, `delivery`, `finance`, `orders`, `products`, `promotions`, `reports`, `reviews`, `riders`, `roles`, `settings`, `support`, `team`, `activity`, `banners`, `campaigns`, `categories`, `deliveries`, `earnings`, `history`, `payouts`, `performance`, `refunds`, `system-health`, `profile`, `more`)
  - **Role Redirects:** `/business/*` and `/rider/*` redirect to `/dashboard/*`, `/account` -> `/profile`, `/bag` -> `/cart`.
- **Fonts:** Local `woff2` files in `public/assets/` (`dm-sans-latin.woff2`, `manrope-latin.woff2`).
- **Original Git status:** Unmodified throughout migration (only untracked directory added is `nextjs/`).
