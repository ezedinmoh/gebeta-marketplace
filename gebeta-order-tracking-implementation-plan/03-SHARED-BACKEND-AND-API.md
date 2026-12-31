# 03 — Shared Backend, API Contracts and Security

## Goal

Provide one stable API used by Next.js and Flutter for order tracking, seller progress, delivery assignments and live rider location.

## 1. API contract principles

- Keep routes under the existing versioned API convention (known prefix: `/api/v1`).
- Reuse existing route structure and auth middleware.
- Return consistent JSON envelopes and error codes used by the project.
- Use server-generated identifiers and timestamps.
- Validate input with the project's existing validation library.
- Paginate event/location history; customer tracking should normally request the latest snapshot, not all GPS history.
- Avoid exposing internal fields, private rider data or another customer's orders.
- Document request/response DTOs once and use them from both clients where practical.

## 2. Customer tracking read endpoints

Audit and extend existing routes instead of duplicating them.

### Checkout tracking snapshot
`GET /api/v1/orders/{checkoutId}/tracking` (or extend the existing detail route if that is the established convention).

Response should contain:
- checkout ID and public tracking code;
- parent aggregate status and human-readable status metadata;
- created/updated timestamps and estimated delivery window if available;
- payment summary (read-only and separate);
- seller orders: seller display name, branch/pickup summary, status, status timestamps, item summaries and progress;
- delivery assignments/journeys: status, rider public profile fields, pickup/destination information, latest permitted location and freshness metadata;
- chronological status events, scoped to this checkout;
- customer-facing issue/next-action information where relevant.

### Track by public code
Extend existing `GET /api/v1/track` or current track-by-code route:
- validate public tracking code;
- return only safe customer-visible fields;
- require appropriate verification if tracking codes are guessable or sensitive;
- do not leak customer contact/address or full location history.

### Latest delivery location
Expose latest location only to an authorized checkout owner or permitted operational role. Include:
- latitude/longitude;
- `recordedAt`, `receivedAt`;
- accuracy, heading and speed if present;
- `isFresh` or enough metadata for client to derive freshness using a documented threshold;
- assignment/journey status.

## 3. Operational write endpoints

Keep existing route conventions, but ensure these operations are authenticated and role-scoped:
- seller accepts/rejects seller order;
- seller updates seller/item fulfillment;
- authorized operations user assigns/reassigns a rider;
- rider accepts/declines an assignment if supported;
- rider updates delivery lifecycle;
- rider submits GPS ping.

Never allow a customer to write operational status.

## 4. GPS ingestion security — mandatory

For `POST /api/v1/deliveries/location` or the current equivalent:
1. Authenticate request.
2. Resolve rider from authenticated user identity on the server.
3. Confirm rider is active and belongs to that user.
4. Confirm the assignment is active and assigned to that rider.
5. Confirm the order/checkout relationship from the assignment; do not trust body `orderId` as authority.
6. Validate coordinates, accuracy and timestamps.
7. Apply rate limits/throttling and reject unreasonable update frequency.
8. Persist ping with server receipt time.
9. Return accepted timestamp and assignment identity.

For location reads:
1. Authenticate request.
2. Verify the requested checkout/order belongs to the customer, or the user has an explicit operational permission.
3. Confirm the assignment belongs to the requested seller order/checkout.
4. Return only the latest permitted location and safe rider fields.
5. Never return other customers' locations or unrelated assignment history.

Add tests proving cross-customer access is denied and a rider cannot submit for another rider's assignment.

## 5. Status transition validation

Centralize transition rules in domain services. Examples:
- `PENDING → ACCEPTED | REJECTED | CANCELLED`
- `ACCEPTED → PREPARING | READY | CANCELLED`
- `PREPARING → PARTIALLY_READY | READY`
- `READY → HANDED_OVER`
- `ASSIGNED → ACCEPTED | CANCELLED`
- `ACCEPTED → PICKED_UP`
- `PICKED_UP → IN_TRANSIT`
- `IN_TRANSIT → ARRIVING | DELIVERED | FAILED`
- `FAILED → RETURNED` or controlled retry/reassignment according to business rules.

Do not blindly enforce these exact transitions if current business rules differ. Document and test the final state machine. Require actor authorization and record an event for each accepted transition.

## 6. Live update transport

First inspect the existing infrastructure. Choose one:
- Existing WebSocket/realtime system, if already implemented and reliable.
- Server-Sent Events, if supported by deployment/runtime and existing architecture.
- Polling as a dependable baseline, with sensible interval/backoff and visibility handling.

A practical initial implementation may use:
- customer snapshot/status refresh every 10–20 seconds while tracking is active;
- latest GPS refresh every 5–10 seconds while the live map is visible and the assignment is active;
- slower refresh when tab/app is backgrounded;
- immediate refresh on page resume, app resume and status mutation.

Treat these as initial tunable defaults, not universal guarantees. Avoid excessive polling and battery drain. Keep the API compatible with a future realtime transport.

## 7. Estimated arrival time

- Do not fabricate an ETA.
- If a routing provider and reliable destination/position data exist, calculate an approximate route-based ETA.
- Label ETA as an estimate and show when it was last calculated.
- If unavailable, show a time range or “ETA unavailable” rather than a fake precise value.
- Never use straight-line distance as if it were road travel time.

## 8. API contract verification

Create/update tests for:
- customer-owned checkout snapshot;
- customer cannot access another customer's checkout;
- public tracking code response privacy;
- seller status mutation authorization;
- rider location ingestion bound to authenticated rider + active assignment;
- location read authorization;
- multi-seller aggregate response;
- missing/stale GPS response;
- invalid coordinate and rate-limit handling;
- consistent response DTOs consumed by both clients.
