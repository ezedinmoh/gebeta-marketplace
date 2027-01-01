# API CONTRACTS — Canonical Order, Payment & Receipt Endpoints

## `POST /api/v1/orders` (Auth required, `Idempotency-Key` supported)
Request:
```json
{
  "requestId": "string",
  "address": "string",
  "zone": "string",
  "customerName": "string",
  "customerPhone": "string",
  "location": { "lat": 9.0192, "lng": 38.7525 },
  "paymentMethod": "Chapa | Direct Bank Transfer | Telebirr | CBE Birr | Cash on delivery",
  "paymentProvider": "telebirr | cbe-birr | cbe-mobile | boa | null",
  "promoCode": "string | null",
  "items": [{ "productId": "string", "size": "S | M | L | null", "quantity": 1 }]
}
```
Creates parent `Checkout`, N seller `Order` rows, central `Payment` (`PENDING`), audit log, and notifications inside one Prisma transaction.

## `GET /api/v1/payments/accounts` (Public)
Returns active receiving accounts configured by Admins in Neon PostgreSQL (`{ accounts: [...] }`).

## `GET / POST /api/v1/admin/payment-accounts` (Auth: `super_admin` | `manager`)
Lists or creates receiving accounts (`paymentMethod`, `provider`, `bankName`, `accountHolder`, `accountNumber`, `branch`, `instructions`, `currency`, `active`, `sortOrder`).

## `PATCH / DELETE /api/v1/admin/payment-accounts/[id]` (Auth: `super_admin` | `manager`)
Updates or deletes a receiving account and writes an `AuditLog` entry.

## `POST /api/v1/payments/receipt` (Auth: owning customer)
Request:
```json
{
  "checkoutId": "string",
  "receiptBase64": "string",
  "mimeType": "image/jpeg | image/png | application/pdf",
  "provider": "string | null",
  "reference": "string | null"
}
```
Validates magic bytes & size (≤ 5 MB), stores privately on Cloudinary (outside test env), sets status strictly to **`PENDING_VERIFICATION`**.

## `POST /api/v1/payments/verify` (Auth: `super_admin` | `manager`)
Request:
```json
{
  "paymentId": "string",
  "approve": true,
  "reason": "Required (>= 3 chars) when approve is false"
}
```
Transitions `PENDING_VERIFICATION` → `PAID` or `REJECTED`, mirrors to `Checkout` + `Order`, records `reviewedById`, `reviewedAt`, `rejectionReason`, audit log, and customer notification.
