# 05 — Next.js Customer Tracking Experience

## Goal

Deliver polished, responsive Gebeta tracking pages inspired by Liyu Cafe's interaction quality, but designed for a multi-seller marketplace.

## 1. Page structure

Inspect existing routes and preserve current routing conventions. Build or upgrade the equivalent of:

### A. Order tracking overview
Customer opens this after successful checkout or from order history.
- public tracking code and checkout reference;
- aggregate checkout status;
- clear progress timeline;
- order summary and payment status separately;
- seller cards, each with seller name, branch/location summary and independent fulfillment status;
- item-level status when supported;
- delivery summary and rider details when assigned;
- estimated arrival only when backed by a real calculation;
- actions: view live map, contact seller/support/rider where permitted, view order details.

### B. Live delivery tracking
- geographical Leaflet map;
- rider marker, customer destination, optional seller pickup markers;
- road route when available;
- last location update and accuracy/freshness;
- rider public details and delivery status;
- recenter/zoom/fullscreen/layer controls;
- fallback when GPS or route is unavailable;
- clear indication if a checkout has multiple deliveries/riders.

### C. Order detail
- checkout and seller order breakdown;
- product quantities and prices;
- seller-level progress;
- payment summary;
- status history with timestamps;
- delivery assignment information;
- cancellation/refund/help information only where supported by actual business rules.

## 2. Multi-seller UX rules

Do not show one restaurant-style timeline as if all items share one preparation flow.

For a checkout with three sellers, render three independently progressing seller sections. If two riders are assigned, show two delivery journeys or an understandable grouped view. Clearly distinguish:
- seller preparation;
- pickup/hand-over;
- rider transit;
- final delivery.

Parent status is a concise summary; seller and delivery sections provide the detail.

## 3. Liyu Cafe pattern adaptation

Study and adapt:
- `LiveStatus.tsx` → status timeline/step display.
- `DeliveryLeafletMap.tsx` → map controls, markers, route and layers after provider audit.
- `StatusVideo.tsx` → optional short status media for meaningful milestones.
- `TrackMapDialog.tsx` → expanded map interaction.
- `OrderChatDialog.tsx` → contact/chat only if Gebeta has an authorized messaging/contact backend.
- `RouteMap.tsx` → route display pattern, not restaurant-specific route assumptions.

Keep Gebeta typography, colour tokens, component conventions and navigation. Do not copy Liyu Cafe branding or hardcode its restaurant states.

## 4. Status visuals/videos

- Map each video/illustration to an actual Gebeta status.
- Use only assets that exist or are intentionally added and licensed.
- Do not block the page while video loads.
- Provide reduced-motion/accessibility fallback.
- Avoid playing a video for every tiny status change.
- If no suitable asset exists, use a native icon/illustration and do not invent media URLs.
- Never use animation to imply a status that the server has not confirmed.

## 5. Data integration

- Replace local/demo tracking reads for real orders with the shared tracking API.
- Ensure checkout success page uses the backend checkout/order identifier returned by awaited API placement.
- Do not display local temporary IDs as if they were backend IDs.
- Keep demo fixtures isolated and visibly labelled.
- Remove customer-facing controls that directly set real order progress.
- Handle expired/invalid tracking code and unauthorized access without leaking existence of another customer's order.

## 6. UI states

Implement:
- initial skeleton/loading;
- order not found;
- unauthorized;
- seller awaiting confirmation;
- partial acceptance/rejection;
- preparation/packing;
- partial readiness;
- ready for pickup;
- rider assigned but no GPS yet;
- live GPS;
- delayed/stale GPS;
- route unavailable;
- multiple seller orders and multiple delivery assignments;
- delivery failed/returned;
- delivered;
- cancelled;
- network error and retry.

## 7. Performance and accessibility

- Lazy-load map code where practical.
- Avoid re-rendering the entire page on every GPS ping.
- Keep map and status polling independent.
- Stop or slow polling when tab is hidden and refresh on visibility return.
- Clean up timers, subscriptions and map listeners.
- Keyboard-accessible dialogs and controls.
- Clear contrast, text labels and status icons; do not rely on colour alone.
- Test narrow mobile viewport and desktop layouts.

## 8. Acceptance criteria

- Real order data comes from the API.
- Multiple sellers are displayed independently.
- Map marker uses latest authorized backend GPS, not a hardcoded coordinate.
- Stale GPS is visibly stale.
- Customer cannot mutate real order status.
- Tracking page handles no-rider/no-location states.
- Existing order history and checkout success navigation continue to work.
