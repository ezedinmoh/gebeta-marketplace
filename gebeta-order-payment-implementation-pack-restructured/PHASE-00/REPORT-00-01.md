# Work Package 00-01 Report — Repository, Customer Journey, Backend & Database Audit

> **Phase 00 override honored:** Audit only. Zero application source code, schema, migrations, dependencies, database records, or UI files were modified.

## 1. Repository & Runtime Baseline
- **Root:** `/home/ezedinmoh/Projects/gebeta-marketplace`
- **Branch / Commit:** `main` at `e0f50ef` (5 commits ahead of `origin/main`, clean tree)
- **Toolchain:** Node `v24.20.0`, pnpm `12.3.4`, Flutter at `~/Development/flutter/bin/flutter`
- **Database:** SQLite3 (`gebeta-nextjs/prisma/dev.db`) via Prisma 6; schema verified **100% portable to Neon / Supabase PostgreSQL** (`cuid()` IDs, standard types, zero `@db.*` locks).

## 2. Verified Backend Order & Payment Layer (`gebeta-nextjs/src/server/`)
| Module | Exported Symbols | Status |
|---|---|---|
| `orders/pricing.ts` | `PAYMENT_METHODS`, `TRANSFER_PROVIDER_IDS`, `PHONE_PATTERN`, `CURRENCY`, `parseSizePrices`, `resolveUnitPrice`, `zoneSurcharge`, `quoteTotals` | `VERIFIED` |
| `orders/order-service.ts` | `quoteCheckout`, `placeCheckout`, `listCustomerOrders`, `listCustomerCheckouts`, `getCheckoutDetail`, `cancelCheckout`, `transitionOrderStatus`, `listSellerOrders`, `getSellerOrder`, `listAdminCheckouts`, `trackCheckoutByCode` | `VERIFIED` |
| `payments/payment-service.ts` | `getPaymentForCheckout`, `getPaymentById`, `submitReceipt`, `reviewBankTransfer`, `requestRefund`, `listRefunds`, `approveRefund`, `rejectRefund` | `VERIFIED` |
| `payments/fee-service.ts` | `getFeeConfig`, `updateFeeConfig` | `VERIFIED` |
| `storage/receipt-store.ts` | `receiptExtension`, `saveReceipt` | `VERIFIED` |

### API Routes Covering Order & Payment (`/api/v1/*`)
- `/checkout/quote`, `/orders`, `/orders/[id]`, `/orders/[id]/cancel`, `/orders/[id]/status`, `/track`
- `/seller/orders`, `/seller/orders/[id]`
- `/payments`, `/payments/[id]`, `/payments/receipt`, `/payments/verify`, `/payments/refund`
- `/admin/orders`, `/admin/fees`, `/admin/refunds`, `/admin/refunds/approve`

## 3. Customer Journey Trace
- **Next.js (`gebeta-nextjs/`):** `auth-service.ts`, `order-service.ts` (`listCustomerOrders`), `checkout-service.ts` (`trackOrderByNumber`), `marketplace-service.ts` (`getSellerShop`/`getSellerProducts`), and `review-service.ts` (`fetchApproved*`/`submit*`) are connected to `/api/v1/*`.
- **Flutter (`gebeta-flutter/`):** `GebetaApiClient`, `SecureTokenStore` (`flutter_secure_storage 11.2.0`), `GebetaApiService`, `GebetaRepository` helpers, and `GebetaState` API methods are built and tested. **Gap:** Flutter checkout, payment receipt upload, order tracking, and history **screens** still call legacy local/sync `GebetaRepository` methods instead of the live API helpers.

## 4. Gap Matrix & `NEEDS_DECISION`
| Area | Status | Action Required |
|---|---|---|
| Backend checkout/pricing/payment/refund/receipt engine | `VERIFIED` | Already implemented & tested (`order-scenarios.test.ts` 31/31) |
| Chapa live gateway | `NEEDS_DECISION` | Recorded-only (`provider = chapa`), no live credentials/webhook approved |
| Flutter checkout/order/payment **API methods & UI wiring** | `MISSING` | Wire `quoteCheckout`, `getCheckout`, `submitReceipt`, `cancelCheckout`, `trackCheckout` in `GebetaApiService` + Flutter screens |
| Next.js legacy `dashboard/` client stores | `PARTIAL` | Migrate remaining local demo reads in `src/services/dashboard/*` to `/api/v1/*` |
| Gmail SMTP live test | `BLOCKED` | Port `587` timed out in this sandbox; verify locally on developer machine |
| Neon / Supabase migration | `DEFERRED` (Phase 07) | Schema is portable; keep SQLite3 for core phases per Master Instructions |

## 5. Approval Gate
Stopping here per **Phase 00** approval gate. Approve to proceed to **Next Phase: Wiring Flutter `GebetaApiService` for Checkout Quote, Payment Receipt Upload, Order Cancel & Tracking** (no duplicate backend work!).
