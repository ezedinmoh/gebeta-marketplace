# 07 — End-to-End Validation and Acceptance Tests

## Goal

Prove that checkout, seller fulfillment, delivery, GPS and tracking work consistently across both clients, including failure and security cases.

## 1. Test fixtures

Create controlled test data (never use real customer addresses or live rider coordinates):
- one checkout with one seller;
- one checkout with three sellers;
- one checkout with partial seller rejection;
- one checkout with multiple delivery assignments;
- one order with no rider assigned;
- one assigned rider with no GPS ping yet;
- one active rider with fresh GPS;
- one rider with stale GPS;
- one failed/returned delivery;
- one fully delivered checkout.

Label demo data and keep it separate from production.

## 2. Domain unit tests

Test:
- parent checkout aggregation;
- partial seller readiness;
- partial seller rejection/cancellation;
- multiple delivery assignments;
- one delivery completed while another remains active;
- final completion only after all active required portions complete;
- valid/invalid seller status transitions;
- valid/invalid delivery transitions;
- item readiness aggregation if item-level status exists;
- payment state does not incorrectly overwrite delivery status.

## 3. API/security tests

Test:
- authenticated customer can fetch own tracking snapshot;
- customer A cannot fetch customer B's checkout;
- tracking code returns only allowed public fields;
- customer cannot mutate seller/delivery status;
- seller can mutate only own seller orders;
- rider can submit location only for their own active assignment;
- rider cannot spoof another rider ID;
- rider cannot submit GPS to an unrelated order;
- location read is limited to checkout owner/authorized operations;
- invalid coordinates, stale timestamps and excessive request frequency are rejected or handled safely;
- status event actor and timestamp are recorded.

## 4. GPS/map tests

- no location yet;
- fresh GPS;
- delayed GPS;
- stale GPS;
- inaccurate GPS;
- heading unavailable;
- route provider succeeds;
- route provider fails;
- tile provider unavailable;
- geocoder unavailable;
- map attribution is visible;
- switching map layer works only when configured;
- satellite layer is absent unless a compliant provider is configured;
- no simulated location is labelled live.

## 5. Next.js tests

- checkout success opens the correct backend checkout;
- order history opens correct tracking record;
- track-by-code displays returned API record;
- seller cards update independently;
- map displays the correct assignment;
- multiple assignments are understandable;
- polling stops/slows when tab hidden and refreshes on return;
- no unauthorized location is displayed;
- responsive layout works on phone/tablet/desktop.

## 6. Flutter tests

- checkout awaits backend placement and uses returned ID;
- failed placement does not create a false success screen;
- track-by-code uses API result in actual screen;
- status and seller data render correctly;
- map displays the same location as the API;
- app resume refreshes tracking;
- polling/timers/controllers are disposed;
- permission flows work if rider mode exists;
- offline and stale states are understandable.

## 7. Cross-client consistency scenario

Run this exact scenario:
1. Customer places one checkout containing products from Seller A, Seller B and Seller C.
2. Both Next.js and Flutter display the same checkout ID and initial status.
3. Seller A accepts; Seller B accepts; Seller C is still pending.
4. Both clients show the same aggregate status and independent seller states.
5. Seller A begins preparation; Seller B becomes ready; Seller C accepts.
6. Both clients reflect each seller's independent progress.
7. Operations assigns Rider 1 to Seller A and Rider 2 to Seller B/C or a valid grouped delivery journey, according to supported business rules.
8. Authorized rider(s) send GPS updates.
9. Customer sees the correct rider marker(s), timestamps and delivery statuses.
10. One delivery completes; parent checkout remains incomplete while another is active.
11. All required deliveries complete; parent checkout becomes delivered.
12. A different customer cannot access any of these tracking locations.

## 8. Regression checks

Run each project's existing:
- formatter;
- lint;
- type analysis;
- unit/widget tests;
- production build.

Use the exact scripts defined in each `package.json` and Flutter project. Do not invent commands; inspect project scripts first.

Also verify:
- checkout payment flow unchanged;
- Chapa/payment callbacks unaffected;
- authentication and token refresh unaffected;
- order history still works;
- seller/admin operational pages still work;
- no secrets committed;
- no generated build files or local environment files accidentally added.

## 9. Release gate

Do not call the implementation complete if any of these are true:
- checkout tracking uses only local IDs;
- Flutter and Next.js have divergent status rules;
- customer can mutate operational status;
- rider GPS is not assignment-bound;
- customer ownership check is missing;
- live map uses hardcoded/demo coordinates;
- stale GPS looks current;
- OSM attribution/provider policy is missing;
- satellite imagery uses unofficial scraped tile endpoints;
- multi-seller aggregate status is misleading.
