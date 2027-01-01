# Gebeta Marketplace — Shared API Documentation

All clients (Next.js customer web, admin dashboard, business dashboard, Flutter mobile) share the same backend.

## Upload & Asset Endpoints
| Method | Path | Auth | Permissions | Description |
|---|---|---|---|---|
| `POST` | `/api/uploads` | Required | Authenticated (`product`/`business` require `seller`/`manager`/`super_admin`) | Single multipart file upload (`file`, `ownerType`, optional `ownerId`). Returns `{ success: true, data: { asset }, message }`. |
| `POST` | `/api/uploads/multiple` | Required | Same as above | Multi-file upload (`files` field, max 8). Returns `{ success: true, data: { assets }, message }`. |
| `GET` | `/api/assets/:id` | Required | Public assets: any auth user; private assets: uploader or `manager`/`super_admin` | Returns asset metadata. |
| `DELETE` | `/api/assets/:id` | Required | Uploader or `manager`/`super_admin` | Deletes asset if not linked to any `ProductImage` (returns `409 ASSET_IN_USE` otherwise). |

## Catalog Endpoints (`/api/v1`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/vendors` | Public | Lists active marketplace businesses/sellers. |
| `GET` | `/api/v1/products` | Public | Lists available products (`?businessId=&categoryId=`). |
| `POST` | `/api/v1/products/create` | Required | Seller/Super Admin creates a product for an authorized business. |
| `PATCH` | `/api/v1/products/:id` | Required | Seller (own business only) or Super Admin updates a product. |
| `DELETE` | `/api/v1/products/:id` | Required | Seller (own business only) or Super Admin deletes a product. |

## Authentication Endpoints (`/api/v1/auth`)
- `POST /api/v1/auth/register` — always creates `customer` role only.
- `POST /api/v1/auth/login` — web cookie or mobile Bearer + refresh token.
- `POST /api/v1/auth/google` — server-side Google ID token verification (`GOOGLE_CLIENT_IDS`), always creates new users as `customer`.
- `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`

## Order Tracking & Delivery Endpoints (`/api/v1`)
- `GET /api/v1/orders/:id/tracking` — authoritative multi-seller `CheckoutTrackingSnapshotDTO` (owner, seller for own orders, or admin/manager).
- `GET /api/v1/track?code=...` — public progress-only lookup (no PII, no raw GPS).
- `GET /api/v1/deliveries/location?orderId=...` — latest rider GPS (owner, assigned rider, or admin/manager).
- `POST /api/v1/deliveries/location` — rider GPS ingestion (rider identity derived strictly from session; never trusts body `riderId`).
- `POST /api/v1/deliveries/:id/status` — validated delivery transition.

## Standard Error Responses
- `400` — validation error (`INVALID_FILE_TYPE`, `EMPTY_FILE`, `MISSING_FILE`)
- `401` — `UNAUTHENTICATED`
- `403` — `FORBIDDEN`
- `404` — `ASSET_NOT_FOUND` / `BUSINESS_NOT_FOUND` / `NOT_FOUND`
- `409` — `ASSET_IN_USE` / conflict
- `413` — `FILE_TOO_LARGE`
- `502` / `503` — Cloudinary error or missing credentials
