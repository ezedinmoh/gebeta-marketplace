# 06 — Flutter Customer Tracking Experience

## Goal

Integrate the same authoritative tracking backend into Flutter and deliver a native-feeling mobile tracking experience consistent with the Next.js web app.

## 1. Audit Flutter architecture

Inspect:
- API client and service;
- repository pattern;
- authentication token storage/refresh;
- checkout submission and response handling;
- order state providers/controllers;
- order history, track-by-code and detail screens;
- current custom painter/demo map;
- platform permissions and app lifecycle.

Reuse existing architecture and dependency versions. Avoid creating a parallel API client or duplicate order model.

## 2. Fix checkout linkage first

The existing implementation was observed to call local checkout submission and launch API placement without awaiting it. Verify whether this remains true.

Required behaviour:
1. Submit checkout to the shared backend.
2. Await successful backend response.
3. Store/use authoritative checkout ID and tracking code.
4. Navigate to success/tracking using backend identifiers.
5. On failure, show actionable error and do not pretend a backend order was created.
6. Prevent duplicate checkout submissions with loading/idempotency handling.
7. Reconcile cart state only after confirmed success according to current app conventions.

This is a prerequisite for reliable tracking.

## 3. Shared tracking repository

Add or extend repository methods for:
- fetch tracking snapshot by checkout ID;
- track by public code;
- refresh status/events;
- fetch latest location per authorized delivery assignment;
- refresh on app resume;
- handle unauthorized/not-found/stale responses.

Use the same response contract as Next.js. Do not maintain a separate Flutter-only status aggregation algorithm.

## 4. Customer screens

### A. Tracking overview
- aggregate checkout status;
- progress timeline;
- seller cards with independent progress;
- product/item status if available;
- payment summary separated from fulfillment;
- delivery/rider information;
- view live map action.

### B. Live map
- map renderer selected after package audit;
- OSM-compatible tile provider and visible attribution;
- rider/destination/pickup markers;
- route polyline when available;
- recenter and zoom controls;
- multiple delivery handling;
- location freshness and last-updated time;
- loading/no GPS/stale/network error states.

### C. Order detail/history
- backend order details;
- seller and item breakdown;
- payment status;
- status event history;
- delivery details and support actions where available.

## 5. Remove demo behaviour from real order path

- Replace custom interpolated `_LiveTrackingMap` for real orders with map data from the backend.
- A custom painter may remain as a clearly labelled demo/placeholder, not a live tracking source.
- Wire track-by-code result into the actual displayed tracking state. Do not fetch an API result and then render an unrelated local order.
- Do not simulate status advancement on real orders.
- Keep demo/test fixtures separate from production repository methods.

## 6. Flutter map and lifecycle

- Evaluate `flutter_map` or the existing project map dependency.
- Keep tile URL and attribution in one provider/configuration class.
- Avoid direct dependence on a provider that disallows the app's usage.
- Dispose controllers, streams and timers correctly.
- Pause/slow location polling when app is backgrounded; refresh on resume.
- Handle offline/network transitions.
- Do not request customer device location unless needed for a feature such as “show my position”; viewing rider location does not itself require customer GPS permission.

## 7. Rider GPS app responsibility

First establish whether the Flutter application includes a rider role/workflow. Do not assume customer app should collect rider location.

If rider mode is supported:
- request foreground/background permissions only as required;
- track only during an active accepted assignment;
- bind update to the authenticated rider through the backend;
- stop on delivery completion, cancellation, logout or assignment removal;
- throttle and retry safely;
- send accuracy/heading/speed where available;
- handle denied/revoked permissions and disabled location services.

If rider operations are in a separate app or web dashboard, implement the same secure API there and document that the customer Flutter app is read-only.

## 8. UI quality

- Use Gebeta design tokens, typography and spacing.
- Build native loading/error/empty states.
- Use clear labels and icons in addition to status colours.
- Support small screens and accessibility text scaling.
- Avoid rendering a web page inside Flutter as a substitute for native integration.
- Do not copy Liyu Cafe restaurant-specific labels.

## 9. Acceptance criteria

- Checkout success uses the real backend checkout ID.
- Flutter and Next.js show the same server status for the same checkout.
- Multi-seller and multiple-delivery states are represented.
- Track-by-code loads and displays the API result.
- Real GPS marker is server-backed and freshness-aware.
- No real-order status is generated locally.
- Map and polling resources are disposed/paused appropriately.
