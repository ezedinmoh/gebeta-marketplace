# 04 — Maps, OpenStreetMap and Location Platform

## Goal

Replace illustrative tracking routes with a real geographical map experience, using OpenStreetMap-compatible data and compliant providers. The same backend GPS source must feed Next.js and Flutter.

## 1. Map architecture

Build a small provider abstraction so UI components do not hardcode tile/routing/geocoding endpoints.

Separate concerns:
- **Map renderer:** displays tiles, markers, polylines and controls.
- **Tile provider:** supplies map imagery and attribution.
- **Routing provider:** supplies road route geometry and route distance/duration.
- **Geocoding provider:** converts search text/coordinates to places/addresses.
- **Location API:** Gebeta backend supplies rider GPS and destination/pickup coordinates.

Do not make the frontend call a privileged routing/geocoding API directly if it requires a secret key.

## 2. Next.js map

Inspect existing Leaflet integration and versions. Prefer extending it if compatible.

Expected customer tracking map:
- rider marker with direction indicator where heading is available;
- customer destination marker;
- seller pickup marker(s) when relevant and safe to expose;
- route polyline from routing provider when available;
- fit-bounds on initial load;
- recenter-to-rider and recenter-to-destination controls;
- zoom controls;
- expandable/full-screen map dialog;
- map layer selector only for layers actually configured;
- attribution always visible;
- marker state reflects freshness and assignment status.

Keep the illustrative SVG route only as an explicitly labelled demo/fallback, or remove it from real-order views. Never present a simulated marker as real GPS.

## 3. Flutter map

Inspect the current Flutter package and platform constraints before choosing a library. Evaluate `flutter_map` with OSM-compatible tile providers or the existing project map stack.

Required:
- same tracking DTO and coordinates as Next.js;
- rider, destination and optional pickup markers;
- route polyline;
- fit bounds and recenter;
- zoom controls;
- loading/error/no-location/stale-location states;
- map attribution;
- Android/iOS permission handling if location is requested from the customer device (customer map viewing alone may not need device location permission unless showing their current position).

Do not add a second independent tracking API for Flutter.

## 4. OpenStreetMap tiles and attribution

- Standard OSM raster tile service is suitable for development/testing subject to its tile usage policy, but do not assume it is an unrestricted production CDN.
- For production, select a tile provider with terms and capacity appropriate to Gebeta's traffic.
- Centralize tile URL templates and attribution.
- Display required attribution such as “© OpenStreetMap contributors” and provider attribution where required.
- Respect caching, referer/user-agent and usage restrictions.
- Do not bulk-download or prefetch tiles outside provider policy.

## 5. Satellite imagery

Standard OpenStreetMap tiles do **not** provide satellite imagery.

If the Liyu Cafe reference has a satellite layer:
- inspect which provider actually supplies it;
- verify the provider's current terms, attribution, API key and allowed use;
- configure it as a separate optional layer;
- do not copy unofficial Google tile URLs or scrape map services;
- if no compliant satellite provider is configured, ship the street map only and document the optional provider setup.

Never label a street map layer as satellite.

## 6. Routing and geocoding

### Routing
- Evaluate OSRM or another suitable routing provider behind a server-side adapter.
- Confirm service coverage for the actual Ethiopian delivery areas before depending on it.
- Provide graceful fallback if route service fails: show markers and a straight visual connection clearly labelled “route unavailable” rather than presenting it as a navigable road route.
- Cache route geometry where appropriate and avoid requesting a new route for every GPS ping.

### Geocoding
- Use an approved provider and follow its policy.
- Avoid high-frequency Nominatim autocomplete.
- Debounce search, cache results where allowed and show clear no-result/error states.
- Keep geocoding independent from GPS ingestion.

## 7. Rider GPS collection

### Rider app/operational client
If rider functionality exists in Flutter:
- use foreground location updates only during an active delivery;
- request permission with clear purpose text;
- handle denied, permanently denied, disabled GPS and approximate location;
- send throttled updates to the secure backend;
- stop tracking when assignment ends, rider logs out or permission is revoked;
- retry safely on transient network failures;
- avoid queueing unlimited high-frequency points offline.

If riders use another operational interface, implement the same API contract there. Do not silently assume customer Flutter app is the rider app.

### Suggested update behaviour
- Active delivery foreground: tune around 5–15 seconds or meaningful movement, based on battery/network tests.
- Background: use platform-supported background tracking only if the business explicitly needs it and permissions/store policies are met.
- No active assignment: stop GPS collection.
- Include accuracy and timestamps.
- Reject stale/out-of-order points server-side where appropriate.

## 8. Freshness UX

Use a clear, documented threshold:
- fresh: recent update;
- delayed: older than expected;
- stale/unavailable: marker must be visibly de-emphasized or hidden.

Show “Updated just now”, “Updated 2 min ago” or “Location temporarily unavailable” based on server timestamps. Do not imply continuous realtime precision.

## 9. Security and operational controls

- Never expose rider location before assignment/allowed tracking stage.
- Restrict location visibility to the relevant customer and authorized operations.
- Consider location retention and purge policy.
- Rate-limit ingestion and monitor abuse.
- Do not log precise location unnecessarily in application logs.
- Make provider configuration environment-driven and document fallback behaviour.
