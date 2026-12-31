# 00 — Execution Guide for the AI Implementation Agent

## 1. Mission

Implement Gebeta's complete customer order tracking system for both:
- `gebeta-nextjs/` — customer web application and relevant operational interfaces.
- `gebeta-flutter/` — customer mobile application.

Use the Liyu Cafe project as a reference for the quality and breadth of its tracking experience, including:
- Order tracking, live tracking and order detail pages.
- Leaflet/OpenStreetMap map interactions and map layer controls.
- Rider and destination markers, route display, recenter/zoom and expanded map.
- Location freshness/accuracy presentation.
- Status videos or visual status media.
- Tracking dialogs and customer/rider communication patterns where appropriate.

Gebeta is a multi-seller food and drinks marketplace. Its data model and UX must represent independent sellers, products, seller orders, delivery assignments and possibly multiple riders.

## 2. Required working method

### Step A — Inspect before editing
- Confirm the current repository root and branch.
- Inspect `git status` and recent commits. Do not discard or overwrite user changes.
- Read the complete Prisma schema, relevant migrations, auth/role utilities, order services, delivery services, API routes, checkout flow and current tracking components.
- Inspect the complete relevant Liyu Cafe source files and their dependencies. Do not infer unseen behaviour from filenames.
- Inspect Flutter API client/repository/state/auth, checkout flow, order history and current tracking screens.
- Identify existing packages and versions before adding dependencies.
- Record actual file paths and current behaviour in a concise audit note.

### Step B — Plan against the existing implementation
- Reuse working code where it is correct.
- Extend existing models/services/routes instead of creating duplicate parallel systems.
- Do not create a second tracking subsystem if the current one can be upgraded.
- Confirm whether the existing app uses polling, SSE, WebSockets or another mechanism before choosing a transport.
- If a requirement cannot be safely implemented because a provider credential or product decision is missing, implement a clean provider interface and document the exact configuration required. Do not hardcode fake credentials.

### Step C — Implement in small packages
Complete one phase at a time. For each phase:
1. Read the phase file.
2. Inspect the exact files involved.
3. Implement only that phase's scope.
4. Run relevant formatting, lint, type checks, tests and build checks.
5. Fix regressions before moving on.
6. Update the checklist and report changed files, commands and results.

Do not attempt a giant one-shot rewrite. Do not generate hundreds of microtasks. Keep changes grouped around the phase outcomes.

## 3. Source-of-truth rules

- Prisma/database + server domain services are authoritative.
- Next.js and Flutter are clients of the same API contract.
- The client may optimistically animate local UI only where safe, but must reconcile with server responses.
- The server validates every state transition and records status history.
- The backend determines aggregate checkout status from all seller orders and delivery assignments.
- A client must not infer `DELIVERED` from a local animation, elapsed time or map proximity.
- A rider GPS update must be linked to the authenticated rider and an active assignment; do not trust a client-supplied rider ID as proof of identity.

## 4. Expected implementation outputs

The agent must deliver:
- Updated database schema and migration(s), if required.
- Shared domain/service logic and API contracts.
- Secure tracking and location endpoints.
- Next.js customer tracking pages/components.
- Flutter tracking screens and repository integration.
- Map provider abstraction and documented configuration.
- Tests for aggregation, authorization, state transitions, GPS freshness and cross-client consistency.
- Updated environment variable documentation with safe placeholders only.
- A final implementation report with completed items, files changed, commands run, test results, limitations and manual setup steps.

## 5. Constraints and decisions

### Maps
- OpenStreetMap is a data source/ecosystem, not a single complete map service.
- Standard `tile.openstreetmap.org` tiles provide standard map tiles, not satellite imagery. Do not use them as a satellite layer.
- Use a compliant tile provider for production traffic. Keep tile URL, attribution and provider configuration centralized.
- Use a routing provider such as OSRM or a selected commercial/provider-backed service behind an adapter. Do not assume public demo routing endpoints provide production SLA.
- Use Nominatim only in accordance with its current usage policy; do not use it for high-volume autocomplete or proxy it as an unrestricted production geocoder.
- Do not scrape Google tile endpoints. Any satellite layer requires a provider whose terms explicitly permit the use.

### Location
- Browser geolocation and mobile location require explicit permission and secure platform contexts.
- GPS updates should be throttled and battery-conscious.
- Display `lastUpdatedAt`, freshness, and accuracy when available.
- If location is stale, show “Location last updated …” or “Location unavailable”; never leave a stale marker looking live.
- Store timestamps in UTC and display local time appropriately.

### Privacy
- A customer can view tracking only for a checkout they own or are otherwise explicitly authorized to access.
- A rider can submit GPS only for their own active assignment.
- Admin/operations access must follow existing role and scope rules.
- Do not expose raw location history to unrelated customers or sellers.
- Define location retention and deletion policy using existing project conventions and document any policy decision.

## 6. Phase completion gates

Do not proceed if:
- The schema does not support multiple seller orders and delivery assignments.
- API responses are not consistent between web and Flutter.
- Customer ownership checks are missing.
- Rider identity is trusted from request body rather than authentication + assignment.
- Fake GPS is represented as live.
- Status aggregation can show a parent checkout as fully ready/delivered while one seller/delivery remains incomplete.
- Existing checkout placement still relies on a local-only order ID for real tracking.

## 7. Final report format

At completion, report:
1. Summary of delivered capabilities.
2. Schema/migration changes.
3. API endpoints and response contract.
4. Next.js pages/components changed.
5. Flutter screens/services changed.
6. Map/location providers and required environment variables.
7. Test commands and exact outcomes.
8. Known limitations and manual provider setup.
9. Confirmation that both clients track the same backend order IDs and statuses.
