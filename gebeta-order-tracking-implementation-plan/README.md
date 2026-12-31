# Gebeta Marketplace — Order Tracking Implementation Plan

**Purpose:** Implement a complete, production-oriented order tracking experience across the Gebeta Next.js web application and Flutter mobile application, adapting the proven tracking patterns from the Liyu Cafe project while retaining Gebeta's multi-seller marketplace model.

## Project roots

```text
gebeta-marketplace/
├── gebeta-nextjs/
└── gebeta-flutter/
```

The implementation agent must work from the repository root and inspect **both complete project folders** before changing code. The Liyu Cafe project/source already supplied in the working context is the reference implementation. Do not assume its restaurant-specific data model or copy its branding.

## Plan index

| File | Scope |
|---|---|
| `00-EXECUTION-GUIDE.md` | Agent instructions, repository rules, dependencies and definition of done |
| `01-REFERENCE-AUDIT.md` | Liyu Cafe pages/components to study and Gebeta gaps to verify |
| `02-TRACKING-DOMAIN-AND-DATA-MODEL.md` | Marketplace tracking model, status semantics and database changes |
| `03-SHARED-BACKEND-AND-API.md` | Authoritative APIs, authorization, realtime/polling and GPS ingestion |
| `04-MAPS-AND-LOCATION-PLATFORM.md` | OpenStreetMap, routing, geocoding, tile providers and location lifecycle |
| `05-NEXTJS-TRACKING-EXPERIENCE.md` | Web tracking pages, maps, status videos, chat and responsive UX |
| `06-FLUTTER-TRACKING-EXPERIENCE.md` | Flutter API integration, screens, maps, permissions and lifecycle |
| `07-END-TO-END-VALIDATION.md` | Integration, security, GPS, failure, regression and acceptance tests |
| `08-DELIVERY-CHECKLIST.md` | Final handover checklist and implementation report requirements |

## High-level delivery sequence

1. Audit both apps and Liyu Cafe reference source.
2. Agree on marketplace tracking semantics and schema.
3. Implement the shared backend and secure APIs.
4. Establish the map/location platform and real GPS flow.
5. Implement Next.js tracking experience.
6. Implement Flutter tracking experience.
7. Run end-to-end tests across seller, rider, customer and admin flows.

Do not start UI integration against invented response shapes. The API contract and shared status semantics must be agreed first.

## Non-negotiable architecture rules

- The Next.js app and Flutter app use the **same authoritative backend, database, authentication and business rules**.
- The backend is the source of truth for orders, seller fulfillment, delivery assignments, rider locations and status history.
- Customer clients are read-only for operational order/delivery statuses. Customers must never be able to set an order to `READY`, `PICKED_UP`, `DELIVERED`, or similar.
- A parent checkout can contain multiple seller orders and multiple delivery assignments. Do not model the entire checkout as one restaurant order or assume one rider.
- Payment status is independent from fulfillment and delivery status.
- Never label simulated/demo coordinates as live GPS.
- OpenStreetMap data attribution and each tile/geocoding/routing provider's usage policy must be respected. Standard OSM tiles are **not satellite imagery**.
- Keep secrets and provider keys on the server where applicable. Never expose privileged credentials in browser/mobile bundles.
- Preserve Gebeta's existing design system and brand. Reuse Liyu Cafe patterns selectively, not its restaurant-specific business logic.
- Avoid broad rewrites. Prefer small, reviewable changes that preserve existing working functionality.

## Definition of complete

The implementation is complete only when a real backend checkout can be opened from both clients; seller and delivery progress is accurate for multi-seller orders; an authorized rider can submit real GPS updates; only authorized customers can view their own delivery location; map markers and route/status UI reflect server data; stale/offline GPS is clearly represented; and the automated/manual acceptance checks in `07-END-TO-END-VALIDATION.md` pass.
