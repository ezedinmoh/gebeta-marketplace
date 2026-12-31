# 02 — Marketplace Tracking Domain and Data Model

## Goal

Define one consistent tracking domain that supports one customer checkout containing multiple sellers, different fulfillment progress per seller, and one or more delivery journeys.

## 1. Four independent status dimensions

Do not collapse these into one status field.

### A. Payment status
Keep payment lifecycle independent from order/delivery:
- `PENDING`
- `PROCESSING` (only if already supported and needed)
- `PAID`
- `FAILED`
- `CANCELLED`
- `REFUNDED` / partial refund states if already supported.

Use the project's existing enum and gateway semantics where possible. Never infer payment success from order progress.

### B. Seller-order fulfillment
A seller order progresses independently:
- `PENDING` — awaiting seller decision.
- `ACCEPTED` — seller accepted the order.
- `REJECTED` — seller declined it.
- `PREPARING` — seller is preparing/processing items.
- `PARTIALLY_READY` — some items are ready, others are not.
- `READY` — all required items for this seller order are ready for collection.
- `HANDED_OVER` — handed to an authorized rider/collection process.
- `CANCELLED` — cancelled under permitted business rules.

Avoid forcing every product category through a restaurant kitchen workflow. A packaged drink may be picked/packed, while a prepared meal may be cooking.

### C. Item fulfillment
Add item-level status only if the current business requirements need per-product progress. Recommended flexible values:
- `PENDING`
- `PREPARING`
- `PACKING`
- `READY`
- `UNAVAILABLE`
- `CANCELLED`

Use an appropriate category/fulfillment mode if product types require different labels. Do not add an elaborate workflow engine for this scope.

### D. Delivery assignment/journey
Suggested lifecycle:
- `UNASSIGNED`
- `ASSIGNED`
- `ACCEPTED`
- `PICKED_UP`
- `IN_TRANSIT`
- `ARRIVING`
- `DELIVERED`
- `FAILED`
- `RETURNED`
- `CANCELLED`

Verify existing enums and reuse compatible names. A delivery can include one or multiple seller-order pickups if the business model supports batching.

## 2. Parent checkout aggregate status

Parent checkout status is a **derived summary**, not a copy of whichever seller has advanced furthest.

Design a deterministic aggregation function that considers:
- all seller-order states;
- partial rejection/cancellation;
- item readiness where enabled;
- all delivery assignments and their progress;
- whether a delivery is actually required;
- final completion conditions.

Suggested customer-facing aggregate labels:
- `PLACED` — checkout accepted by system; seller responses pending.
- `AWAITING_SELLERS` — one or more sellers have not responded.
- `CONFIRMED` — all active seller orders accepted.
- `IN_PROGRESS` — one or more sellers are preparing/packing.
- `PARTIALLY_READY` — some seller orders/items ready, others not.
- `READY_FOR_PICKUP` — all active seller orders ready and awaiting collection, where applicable.
- `DELIVERY_ASSIGNED` — delivery has been assigned but not picked up.
- `PARTIALLY_PICKED_UP` — some seller orders collected, others not.
- `IN_TRANSIT` — all required pickups completed and delivery underway.
- `PARTIALLY_DELIVERED` — some portions delivered but checkout not complete.
- `DELIVERED` — all active required seller orders/delivery portions completed.
- `ACTION_REQUIRED` — a seller rejection, delivery failure or customer action needs attention.
- `CANCELLED` — entire checkout cancelled under valid rules.

These are presentation-level examples. Keep internal enums compatible with current code and avoid unnecessary schema proliferation.

### Required aggregation cases

1. Seller A ready, B preparing, C pending → parent must not be `READY`.
2. A delivered, B in transit → parent must not be `DELIVERED`.
3. A rejected, B accepted → show partial issue and preserve B's valid progress.
4. All active seller orders ready, no delivery required → ready/pickup state.
5. Multiple assignments: one delivered and another assigned → show partial delivery.
6. All active required portions delivered → delivered.
7. Cancelled seller order must not block completion of remaining active seller orders, but cancellation must be visible.

Add unit tests for each case.

## 3. Model relationships

Preserve existing models if they already express these relationships:

```text
Checkout
 ├── Payment (separate lifecycle)
 ├── Seller Order A
 │    ├── Order Items
 │    ├── Status Events
 │    └── Delivery Assignment / Journey
 ├── Seller Order B
 │    ├── Order Items
 │    ├── Status Events
 │    └── Delivery Assignment / Journey
 └── Seller Order C ...
```

If supporting a rider journey that groups multiple seller orders, introduce a small `DeliveryBatch`/`DeliveryJourney` model only when required by actual operations. A journey can have multiple assignments/stops, and each stop must map to a seller order or pickup location. Do not introduce a batch model just for theoretical flexibility.

## 4. GPS data requirements

A location ping should include, where available:
- authenticated rider/assignment reference;
- latitude and longitude;
- `recordedAt` (device timestamp) and server `receivedAt`;
- accuracy in metres;
- heading in degrees;
- speed in metres/second;
- optional altitude if already useful;
- source/platform metadata only if needed for diagnostics.

Validate coordinate ranges and reject impossible/invalid values. Do not trust device timestamps alone; server receipt time is required.

Add a tracking-session concept only if it materially helps identify an active journey and prevent unrelated/stale updates. Keep history retention bounded.

## 5. Migration and compatibility

- Inspect production/development data and current enum values before altering.
- Use additive migrations where practical.
- Backfill existing orders safely; never fabricate item progress or GPS.
- Existing historical orders should remain viewable with a sensible fallback timeline.
- Keep payment schema and payment processing untouched unless a verified dependency requires a change.
- Update Prisma client generation and all enum consumers after schema edits.
- Add indexes for checkout/order lookup, assignment status, latest location per assignment and event chronology.

## 6. Domain service acceptance criteria

- One tested function derives parent checkout status from all child records.
- Seller status transitions are validated on the server.
- Item status transitions cannot contradict seller order status.
- Delivery status transitions are validated and idempotent where appropriate.
- Status events record actor, old/new state, timestamp and optional reason.
- No UI component contains the authoritative aggregation algorithm.
