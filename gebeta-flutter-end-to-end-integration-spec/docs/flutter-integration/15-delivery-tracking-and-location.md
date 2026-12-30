# 15 — Delivery, Tracking, and Location

## 1. Roles

- Super Admin/authorized Manager oversee delivery operations and assignments.
- Delivery Partner sees eligible assigned deliveries and updates allowed statuses/location.
- Business Owner handles seller preparation statuses, not unrelated delivery/payment controls.
- Customer sees consolidated order progress and permitted delivery details.

## 2. Customer experience

- Delivery fee and serviceability at checkout.
- Delivery status timeline.
- Assigned partner information when safe and available.
- Location/tracking only when actual tracking data exists.
- Delivery issue reporting.
- Notifications for meaningful status changes.
- Completed/failed/cancelled outcome and next steps.

## 3. Delivery partner workflow

- Availability and workload according to existing policy.
- Assigned delivery list.
- Accept/decline only if current rules permit.
- Pickup, in-transit, delivered, failed, or issue transitions according to existing state machine.
- GPS/location update with permission and privacy controls.
- No access to unrelated orders or customer records.

## 4. Multi-seller delivery policy

Do not assume one rider per seller, one rider per parent order, or a consolidated pickup route. Inspect existing model and mark unresolved assignment/consolidation rules `NEEDS_DECISION`. Customer still sees one parent order with child seller fulfillment progress and the actual delivery structure represented accurately.

## 5. Local testing

A GPS simulator may be used for local tests but must be clearly marked as simulated. It must not claim real live tracking or delivery completion.
