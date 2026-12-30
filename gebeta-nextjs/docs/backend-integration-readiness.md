# Architecture & Backend Integration Readiness

## Internal Architecture
- `src/app/` — Next.js App Router layouts, pages, redirects, global styles, providers, `not-found.tsx`, `error.tsx`.
- `src/lib/navigation.tsx` — Thin adapter mapping router primitives (`Link`, `useNavigate`, `useLocation`, `useSearch`, `useParams`, `useRouter`, `Outlet`, `redirect`) onto `next/link` and `next/navigation`.
- `src/components/` — Preserved UI components, store providers, customer storefront, and role dashboards.
- `src/services/` — Existing local/mock service modules (`auth-service`, `checkout-service`, `marketplace-service`, `order-service`, `dashboard/*`).
- `src/styles/` & `src/*.css` — Original design tokens, Tailwind v4 config, and page stylesheets preserved untouched.
- `public/` — Original images, SVGs, manifest, and local `woff2` fonts.

## Backend Integration Readiness (Future Work)
The existing `src/services/` layer cleanly isolates data access from UI components. Future phases can replace these mock/localStorage implementations with real adapters for:
- Neon PostgreSQL + Prisma ORM
- Server-side sessions & backend-enforced RBAC
- Cloudinary media uploads
- Chapa checkout & direct bank transfer verification
- Live GPS delivery tracking & WebSockets
- REST APIs shared with Flutter mobile clients
