# Gebeta Marketplace — Database Architecture

## Authoritative Database
- **Engine:** Neon PostgreSQL (`neondb`)
- **Prisma Provider:** `postgresql` (`DATABASE_URL` pooled + `DIRECT_URL` direct)
- **Schema file:** `gebeta-nextjs/prisma/schema.prisma`

## Core Catalog & Asset Models
- **`Business`**: Represents one marketplace seller/vendor (`id`, `slug`, `name`, `ownerId`, `status`, `deliveryFee`, `deliveryMinutes`, `address`, `locationLat`, `locationLng`).
- **`Category`**: Marketplace categories (`id`, `slug`, `name`, `sortOrder`, `active`).
- **`Product`**: Multi-vendor catalog item linked to `Business` and `Category`, extended with:
  - `cloudinaryPublicId` (nullable)
  - `gallery` (nullable JSON array of URLs)
  - `featured` (boolean, default `false`)
  - `externalSource` + `externalId` (`@@unique([externalSource, externalId])` for idempotent imports)
  - `productImages` (`ProductImage[]`)
- **`Asset`**: Centralized Cloudinary asset metadata (`publicId` unique, `secureUrl`, `resourceType`, `format`, `originalFilename`, `mimeType`, `size`, `width`, `height`, `folder`, `isPrivate`, `uploadedById`, `ownerType`, `ownerId`).
- **`ProductImage`**: Join table (`productId`, `assetId`, `sortOrder`, `isPrimary`) with `onDelete: Restrict` on `Asset` so shared assets cannot be deleted while referenced by any product.

## Order Tracking & Delivery Models
- **`Checkout`**, **`Order`**, **`OrderItem`** (`fulfillmentStatus`), **`OrderStatusEvent`**, **`Payment`**, **`Refund`**
- **`Rider`**, **`DeliveryAssignment`** (`acceptedAt`, `pickedUpAt`, `deliveredAt`, `failedAt`, `failureReason`), **`DeliveryLocationPing`** (`assignmentId`, `accuracy`, `heading`, `speed`, `recordedAt`, `receivedAt`).

## Safety Guarantees
- All schema changes were additive (`prisma db push` against Neon PostgreSQL with zero deleted tables or rows).
- Existing 21 Gebeta products and 6 active sellers were preserved untouched.
