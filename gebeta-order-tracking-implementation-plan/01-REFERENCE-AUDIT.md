# 01 — Reference Audit: Liyu Cafe and Current Gebeta Tracking

## Objective

Study the Liyu Cafe tracking experience and extract reusable implementation patterns. Then verify the current Gebeta implementation before deciding what to reuse, replace or extend.

## 1. Liyu Cafe reference areas

Inspect the actual source and dependencies for these known areas (paths may differ slightly in the supplied project; locate the real files rather than creating duplicates):

### Pages
- `/order/track`
- `/order/live-track`
- `/order/order-detail`

### Components
- `LiveStatus.tsx`
- `DeliveryLeafletMap.tsx`
- `StatusVideo.tsx`
- `TrackMapDialog.tsx`
- `OrderChatDialog.tsx`
- `RouteMap.tsx`

### Backend/location
- `src/lib/location-service.ts`
- `src/app/api/delivery/location/route.ts`
- `src/app/api/delivery/[id]/location/route.ts`
- `RiderLocation` model and related migrations/services.

### Extract and document
- Page layout and information hierarchy.
- Loading, empty, error, cancelled and completed states.
- Map initialization, tile layers and attribution.
- Rider/destination markers and route rendering.
- GPS permission, update interval, accuracy and stale-location handling.
- Recenter, zoom, expanded map and layer switching.
- Status timeline and status-video mapping.
- Chat interaction and authorization boundaries.
- Polling/realtime strategy, cleanup and retry behaviour.
- Mobile responsiveness and accessibility.
- Provider URLs, credentials, licensing and policy compliance.

**Important:** Earlier inspection found some Liyu tile URLs may use Google Maps tile endpoints. Verify the provider and terms. Do not copy those URLs or scrape tile services.

## 2. Existing Gebeta areas to verify

### Next.js
Known relevant locations include:
- `gebeta-nextjs/prisma/schema.prisma`
- `gebeta-nextjs/src/app/api/v1/orders/`
- `gebeta-nextjs/src/app/api/v1/track/`
- `gebeta-nextjs/src/app/api/v1/deliveries/`
- `gebeta-nextjs/src/server/orders/`
- `gebeta-nextjs/src/server/delivery/`
- `gebeta-nextjs/src/services/location-service.ts`
- `gebeta-nextjs/src/components/order-tracking.tsx`
- `gebeta-nextjs/src/components/tracking-map.tsx`
- `gebeta-nextjs/src/components/delivery-map.tsx`
- `gebeta-nextjs/src/components/dashboard/super-admin/delivery-map-view.tsx`
- `gebeta-nextjs/src/services/checkout-service.ts`

Verify current names/paths before editing.

### Flutter
Known relevant locations include:
- `gebeta-flutter/lib/core/api/`
- `gebeta-flutter/lib/core/services/`
- `gebeta-flutter/lib/core/state/`
- `gebeta-flutter/lib/features/checkout/`
- `gebeta-flutter/lib/features/orders/`
- `gebeta-flutter/lib/features/orders/orders_screens.dart`
- `gebeta-flutter/lib/core/api/gebeta_api_service.dart`

Verify current names/paths before editing.

## 3. Previously identified gaps to re-check

### Domain/data
- `Checkout` is the parent customer checkout.
- `Order` represents an individual seller order.
- `OrderItem` represents a product line.
- `OrderStatusEvent` stores order-level status history.
- `Payment` is a separate payment concern.
- `Rider`, `DeliveryAssignment` and `DeliveryLocationPing` exist.
- `DeliveryAssignment.orderId` was unique, so each seller order could have one assignment but there was no first-class multi-order delivery batch/journey.
- `OrderItem` did not have independent item fulfillment state.
- GPS ping model did not fully capture accuracy, heading, speed and tracking session/freshness metadata.

Re-check schema and migrations; do not assume these gaps remain unchanged.

### Next.js
- `tracking-map.tsx` was an illustrative SVG route, not a geographical live map.
- `delivery-map.tsx` used Leaflet/OpenStreetMap for location selection/basic route, not complete customer live tracking.
- Super-admin delivery map showed simulated Addis Ababa sample coordinates.
- `trackOrderByNumber()` returned progress-oriented fields but did not provide complete per-seller fulfillment plus live rider coordinates.
- `setTrackingStage()` had local/demo-oriented behaviour. Ensure customers cannot mutate real server statuses.
- Location GET did not adequately verify customer ownership of the order.
- Location POST trusted request-body rider/order identifiers too much and did not prove the authenticated rider owned an active assignment.

### Flutter
- Checkout called local `submitCheckout(...)` and then launched API order placement without awaiting it; local ID could be shown before backend confirmation.
- Tracking UI used local state/demo progress and a custom painter route with interpolated rider progress.
- Track-number lookup called an API but the displayed tracking view still resolved local order data.
- No complete real GPS map experience was wired into customer tracking.
- A map tile helper existed but was not integrated into the actual tracking screen.

## 4. Audit deliverable

Before implementation, create a short internal audit table:

| Area | Current implementation | Reusable | Gap/risk | Planned action |
|---|---|---|---|---|
| Checkout ID linkage | Verified behaviour | Yes/No | ... | ... |
| Parent checkout status | ... | ... | ... | ... |
| Seller order status | ... | ... | ... | ... |
| Item status | ... | ... | ... | ... |
| Delivery assignment | ... | ... | ... | ... |
| GPS ingestion | ... | ... | ... | ... |
| Customer tracking API | ... | ... | ... | ... |
| Web map | ... | ... | ... | ... |
| Flutter map | ... | ... | ... | ... |
| Status media | ... | ... | ... | ... |
| Chat/contact | ... | ... | ... | ... |

Do not proceed to domain implementation until actual current code has been checked against these findings.
