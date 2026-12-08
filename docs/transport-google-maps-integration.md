# End-to-end Google Maps integration for school transport

| Field | Value |
| --- | --- |
| **Author** | TBD |
| **Date** | 2026-08-18 |
| **Status** | Implemented (flags default off) |
| **Host** | Tenant only (`NEXT_PUBLIC_HOST_TYPE=tenant`) |
| **Repo** | `school-management-application` |

---

## Overview

EduX transport today can register vehicles, pickup points, drivers, and student assignments, but it has **no Route model**, **no map**, and **no live bus position**. Auto-assign (`autoAssignVehicles` in `lib/backend/modules/transportation/transportation.service.js`) fills empty `vehicleId` with **any** school vehicle that has seats. The parent portal (`app/(dashboard)/parent-portal/transport/page.tsx`) is a static card of pickup / vehicle / driver. Pickup-point create/edit still requires typed lat/lng.

This design adds an **ops-built route** (ordered pickup points + a vehicle pool), **Google Maps Platform only** for the interactive map and the blue driving polyline, and **trip-scoped live tracking** so parents see the bus only while the assigned driver has started a trip. Routing secrets stay on the server. The browser loads Maps JS once per page visit and then only moves a marker. Auto-assign and student assignment are tightened so a student can only ride a vehicle whose route contains that student's pickup point.

---

## Background & Motivation

### Current state (must not be redesigned away)

There is **no `Route`** (or trip) table. Existing Prisma models in `prisma/schema.prisma`:

| Model | Role today |
| --- | --- |
| `VehicleCategory` | Type, occupancy, amenities |
| `Vehicle` | Named bus/van with `capacity`, `status` |
| `VehicleDriverAssignment` | Driver (`Teacher.employeeType = driver`) ↔ vehicle |
| `PickupPoint` | `name`, `address`, `latitude`, `longitude`, unique per tenant name |
| `StudentTransportAssignment` | Enrollment → pickup point, optional `vehicleId` / `categoryId` |

Tenant relations already list these five (`Tenant` transportation block around lines 507–512). Composite FKs follow the house style (`fields: [vehicleId, tenantId]`, `@@unique([id, tenantId])`).

Service / API stack already in use:

- Service: `lib/backend/modules/transportation/transportation.service.js` (`haversineDistance`, `findNearestPickupPoint`, `autoAssignVehicles`, `getMyRoster`, `reportVehicleDelay`, seat checks)
- Controller: `lib/backend/modules/transportation/transportation.controller.js` (scopes vehicles via `ScopeResolver.getAllowedTransport`)
- Routes: `app/api/transportation/*/route.ts` → `Guard.action` → `invokeBackendController`
- Client: `lib/api/transportation.ts` + `hooks/use-transportation.ts`
- Notifications: `transport-notifications.js` → `NOTIFICATION_EVENTS.TRANSPORT_BUS_DELAYED` (`bus_delayed`)
- Parent: `GET /api/parent/transport` → `ParentsService.getMyChildrenTransport` → static cards
- Driver UI: `/transportation/my-roster` (roster + delay link if `transport:write`)
- Pickup create: `/transportation/pickup-points/create` types numbers through `parseRequiredCoordinate` (`lib/transport/form-options.ts`)
- `package.json` has **no** map library (`leaflet`, `@vis.gl/react-google-maps`, etc.). GCS (`@google-cloud/storage`) is unrelated.

RBAC (already seeded):

| Code | Who |
| --- | --- |
| `transport:read` | Transport Manager, School Admin |
| `transport:read:assigned` | Driver (engine treats this as granting `transport:read`; `ScopeResolver.getAllowedTransport` then limits to assigned vehicle IDs) |
| `transport:write` | Transport Manager — vehicles / pickup CRUD, delay report |
| `transport:assign` | Transport Manager — student assignments + auto-assign |

`hasPermission` in `lib/backend/rbac/engine.js` already implements "scoped code grants the base action", so Drivers can hit `GET /api/transportation/my-roster` which guards `transport:read`. They **cannot** hit delay (`transport:write`). Default role seed is `DEFAULT_ROLE_SEED_VERSION = 3` (`lib/backend/rbac/seed-version.js`).

Transport is an **optional product module** (`lib/modules/product-modules.js` key `"transport"`). `Guard.action` fail-closes if the tenant is not entitled.

### Pain points

1. Ops cannot express "Bus 01 runs Main Gate → Lake View → Sector 9". Auto-assign therefore puts any leftover student on any leftover bus.
2. Pickup points are lat/lng numbers with no visual check that a road exists between them.
3. Parents cannot see whether the bus has left, where it is, or if the phone signal died.
4. Drivers have a roster but no trip lifecycle; GPS exists only on staff attendance check-in (`navigator.geolocation.getCurrentPosition` in `app/(dashboard)/staff-attendance/page.tsx`).

### Why Google Maps Platform only

Product decision: **Google Maps Platform exclusively**. Do not add Mapbox, Mappls, OSRM, or a second tile provider. India SKUs are generous (Dynamic Maps and Compute Routes Essentials: **70,000 free events/month** each). We still design for **one map load per page visit** and **one Routes call per hop**, not per GPS ping.

---

## Goals & Non-Goals

### Goals

1. **Manual route builder.** Ops name a route, pick a start, then repeatedly answer "what's the next stop?" System suggests; it never auto-creates a route or a TSP order.
2. **Road-exists check + blue driving path** via Routes API Compute Routes Essentials, called **only from our backend**.
3. **Live parent tracking** while a driver-started trip is in progress; hide the map when the trip ends or has not started.
4. **Coherent bus-to-route model.** Route = ordered pickup points + 0..N vehicle pool. Auto-assign and student assignment only use vehicles whose route contains that pickup point.
5. **Cost and secret hygiene.** Server key never reaches the browser. One Maps JS load per visit. Cached polyline reused for live view.
6. **Staged rollout** behind env feature flags on the **tenant** Vercel project only.

### Non-goals (v1)

- Mapbox / Mappls / OSM routing or tiles
- Auto-generated routes, TSP, name-prefix clustering (`1a`/`1b`), live traffic
- Drag-reorder of stops (nice-to-have later)
- Hardware GPS, RFID attendance, Google Fleet Engine, Navigation SDK
- Full GPS breadcrumb history (unless we later decide storage is cheap)
- ETA from bus → child's pickup, or push "driver started" (interfaces reserved; not required to ship)
- 24/7 tracking when no trip is active
- Company-host maps or company-project Google keys
- Websockets / Redis pub-sub (Vercel serverless stays request/response)

---

## Key Decisions

| # | Decision | Rationale |
| --- | --- | --- |
| 1 | **Google Maps Platform only.** Maps JavaScript API in the browser; Routes API Compute Routes Essentials on the server. | Product lock-in. India free caps are large enough for school-scale usage if we cache polylines. |
| 2 | **Routes are ops-authored.** Suggestions only. No auto-create, no TSP, no name-prefix clustering. | Users know stop names ("Main Gate"), not coded clusters. List is source of truth. |
| 3 | **New tables, not a `routeId` bolted onto `Vehicle`.** `TransportRoute`, `TransportRouteStop`, `TransportRouteVehicle`, `TransportTrip`. | A route is an ordered stop list plus a vehicle *pool*. A vehicle is not itself a route. Existing five models stay. |
| 4 | **A pickup point is on at most one route.** Unique `(tenantId, pickupPointId)` on `TransportRouteStop`. | Matches agreed UX: already-routed stops are not addable; search shows disabled "already on {RouteName}". |
| 5 | **Route start is stored on the route, not as an exclusive pickup point.** `startName` / lat / lng / optional `startPickupPointId`. | Many routes leave the same school gate. If school were a normal `PickupPoint` stop, uniqueness would allow only one route to start there. Students are never assigned to the depot start unless it is also a stop. |
| 6 | **A vehicle belongs to at most one route.** Unique `(tenantId, vehicleId)` on `TransportRouteVehicle`. | Live trip and auto-assign need an unambiguous path. Pool is still 0..N vehicles *per* route. |
| 7 | **Do not require bus count up front.** Demand is `ceil(active students on those stops / seats)` and is displayed, not enforced as a create-time quota. | Agreed UX. Ops attach vehicles when they have them. |
| 8 | **Auto-assign and student assignment become route-aware.** | `autoAssignVehicles` today picks any seat in the school. After this change it only considers vehicles on a route that contains the assignment's pickup point. Manual assign rejects a vehicle whose route does not contain the stop (empty `vehicleId` still allowed). |
| 9 | **Routing only from the backend.** `GOOGLE_MAPS_SERVER_KEY`. Browser uses `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY` restricted to Maps JavaScript API + HTTP referrers. | Protects the Routes secret. Vercel IPs are dynamic — **do not IP-restrict the server key**; restrict it by API. |
| 10 | **One map load per page visit.** GPS ticks move the marker only. Polyline computed on hop-add or trip start, then stored. | Dynamic Maps is the expensive browser SKU. Compute Routes must not run on every ping. |
| 11 | **Trip, not 24/7.** Last lat/lng/`updatedAt` on `TransportTrip`. No breadcrumb table in v1. | Matches "driver starts/ends from My roster". Cheap writes. Parents see the bus only while `status = in_progress`. |
| 12 | **Parents poll; no websocket.** Visible-tab poll ~10–15s while in progress; ~30–60s "has it started?" otherwise. | Next.js on Vercel has no process-local socket layer. Polling is independently deployable. |
| 13 | **New permission `transport:trip` for trip start / ping / end.** Granted to the default Driver role. Trip handlers check `transport:write` **or** `transport:trip` via `Guard.anyAction`. Do **not** name this `transport:write:assigned` — the engine treats `module:action:scope` as granting unscoped `module:action`, so Drivers would get full vehicle/pickup CRUD. | Drivers have `transport:read:assigned` but not `transport:write`. Reusing `transport:write` (or `transport:write:assigned`) would either lock drivers out or over-grant vehicle CRUD. Bump `DEFAULT_ROLE_SEED_VERSION` to 4. |
| 14 | **Feature flags, not a new entitlement key.** Transport is already optional (`TenantModuleEntitlement.moduleKey = "transport"`). Add env flags `TRANSPORT_ROUTES_ENABLED` and `TRANSPORT_LIVE_TRACKING_ENABLED` (plus `NEXT_PUBLIC_*` mirrors) like `COMM_*`. | Staged rollout inside an already-entitled module. Company project does not set these. |
| 15 | **Official Maps JS wrapper `@vis.gl/react-google-maps`.** One `APIProvider` per page. | No map library today. This is Google's supported React wrapper; we can keep a single map instance and update overlays. |
| 16 | **No Places Autocomplete in v1.** Start is search-existing-pickup-points **or** click-on-map. Stop search is pickup-point name only. | Avoids a second SKU and a session-token implementation. Pickup points already have names ops know. |

---

## Proposed Design

### Architecture

```mermaid
flowchart LR
  subgraph Browser["Tenant browser"]
    OpsUI["Route builder<br/>/transportation/routes"]
    DriverUI["My roster<br/>Start / ping / End trip"]
    ParentUI["Parent transport<br/>live map"]
    MapsJS["Maps JS<br/>restricted key"]
  end

  subgraph Next["Next.js App Router — tenant project"]
    API["app/api/transportation/*<br/>app/api/parent/transport*"]
    Guard["Guard.action + entitlements"]
    Ctrl["transportation.controller.js"]
    Svc["transportation.service.js"]
    GClient["google-routes.client.js"]
    TripSvc["transport-trips.service.js"]
  end

  subgraph Data["Postgres / Prisma"]
    PP[PickupPoint]
    R[TransportRoute]
    RS[TransportRouteStop]
    RV[TransportRouteVehicle]
    T[TransportTrip]
    STA[StudentTransportAssignment]
    V[Vehicle]
  end

  GoogleRoutes["Google Routes API<br/>Compute Routes Essentials"]

  OpsUI --> API
  OpsUI --> MapsJS
  DriverUI --> API
  ParentUI --> API
  ParentUI --> MapsJS
  API --> Guard --> Ctrl --> Svc
  Ctrl --> TripSvc
  Svc --> GClient --> GoogleRoutes
  Svc --> PP & R & RS & RV & STA & V
  TripSvc --> T & V
```

Company host is unchanged. `assertCompanyNotOnTenantApi` already blocks company users from `/api/transportation/*` (`lib/backend/auth/company-boundary.js`).

### Domain model

```text
TransportRoute
  start (name + lat/lng, optional pickupPointId)     // not exclusive
  stops[] = ordered PickupPoints                     // each pickup on ≤ 1 route
  vehicles[] = pool 0..N                             // each vehicle on ≤ 1 route
  cached full polyline + totals

TransportTrip
  one in-progress trip per vehicle
  lastLat / lastLng / lastPingAt
  polyline snapshot copied at start
```

Demand (display only):

```
demandBuses = ceil(activeStudentsOnRouteStops / seatLimit(vehicle))
```

`seatLimit` already exists as `vehicleSeatLimit` (vehicle.capacity, else category.occupancy).

### Route builder UX

Screen: `/transportation/routes/create` and `/transportation/routes/[id]/edit`.

1. Name the route (unique per tenant, same pattern as `uniquePickupPointPerTenant`).
2. Pick **start**: search existing pickup points by name, **or** click the map. If the chosen pickup is already a *stop* on another route, reject. If it is unused, we may set `startPickupPointId` (does **not** consume the "one route" uniqueness until/unless it is also added as a stop — start is not a `TransportRouteStop`).
3. Then only "what's the next stop?"
   - Suggestions: **3 nearest unused** active pickup points from the last vertex (start if no stops yet), using existing `haversineDistance`. Show **name + km**.
   - Search by name for a farther stop.
   - Already-routed: not addable; if searched, show disabled "already on {RouteName}".
   - Map click-to-add: clicking a marker for an unused point is equivalent to picking it from the list.
4. Before commit, backend calls Google Routes for last-vertex → candidate.
   - Path exists: store hop polyline, draw blue path, add stop.
   - No route: **hard warn**, prefer don't add: *"No driveable road from {A} to {B}."* Ops can dismiss only via an explicit override we **do not ship in v1** — treat as block.
5. Far-stop soft warn (do not block). Trigger when

   ```
   d(chosen) >= 2 * d(nearestUnused)   OR   d(chosen) - d(nearestUnused) >= 1.0 km
   ```

   Offer "Use nearer instead" / "Add anyway". Persist a client `sessionStorage` key `transport.routeBuilder.farWarn.{routeId}` so we don't nag again on that draft.
6. Equal-distance left vs right: both appear as named suggestions; user picks; **no** warning.
7. Ordered list on the left is source of truth. Map is visual + click-to-add. v1: no drag-reorder (PATCH sequence later).
8. Vehicle pool editor on the same page (attach/detach existing vehicles). Show demand vs attached seats.

### Google Maps usage

| Call | When | Who | SKU (India) |
| --- | --- | --- | --- |
| Maps JavaScript API load | Once per route-builder or parent-live page visit | Browser, restricted key | Dynamic Maps (India) — 70k free |
| `computeRoutes` last→candidate | On add-stop (and optional preview) | Server, `GOOGLE_MAPS_SERVER_KEY` | Compute Routes Essentials (India) — 70k free |
| `computeRoutes` full path | **Not** on every hop if we concatenate stored hop polylines; optional rebuild when editing | Server | same |
| GPS ping | 10–15s while trip active | **Our** API only | $0 Google |
| Parent poll | 10–15s while in progress | **Our** API only | $0 Google |

Server request (Essentials field mask **only** — do not request traffic/tolls or we bill Pro/Enterprise):

```http
POST https://routes.googleapis.com/directions/v2:computeRoutes
X-Goog-Api-Key: $GOOGLE_MAPS_SERVER_KEY
X-Goog-FieldMask: routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline
Content-Type: application/json
```

```json
{
  "origin": { "location": { "latLng": { "latitude": 12.97, "longitude": 77.59 } } },
  "destination": { "location": { "latLng": { "latitude": 12.99, "longitude": 77.62 } } },
  "travelMode": "DRIVE",
  "routingPreference": "TRAFFIC_UNAWARE",
  "polylineQuality": "OVERVIEW",
  "computeAlternativeRoutes": false,
  "languageCode": "en-IN",
  "regionCode": "IN"
}
```

Empty `routes[]` or Google `ZERO_RESULTS` → not driveable.

Implementation file: `lib/backend/modules/transportation/google-routes.client.js` with `computeDriveHop({ origin, destination })` returning `{ ok, encodedPolyline, distanceMeters, durationSeconds, error }`. Timeout 5s. Never log the API key. Cache-key is unused in v1 because each hop is user-initiated and persisted.

Map component: `components/transportation/maps/transport-map.tsx`

- Wraps `@vis.gl/react-google-maps` `APIProvider` + `Map` once.
- Props: `markers[]`, `polylines[]` (encoded → `geometry.encoding.decodePath` once), `onMapClick`, `busPosition`.
- **Do not** remount `APIProvider` on GPS ticks. Parent live view updates only the bus `AdvancedMarker` position.
- If `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY` is missing or flags are off, render a non-map fallback (stop list / "Bus hasn't started yet") — never throw.

Default map center: last stop, else start, else first active pickup, else `{ lat: 20.5937, lng: 78.9629 }` (India) at zoom 5.

### Live tracking

```mermaid
sequenceDiagram
  actor Driver
  participant Roster as /transportation/my-roster
  participant API as /api/transportation/vehicles/:id/trips
  participant DB as TransportTrip
  actor Parent
  participant Portal as /parent-portal/transport
  participant Live as GET /api/parent/transport/live

  Driver->>Roster: Start trip
  Roster->>API: POST start
  API->>DB: insert in_progress + copy route polyline
  loop every 10–15s while visible
    Driver->>API: POST ping {lat,lng,accuracy}
    API->>DB: update lastLat/Lng/PingAt
  end
  loop every 10–15s while tab visible and trip in progress
    Parent->>Live: GET ?enrollmentId=
    Live->>DB: last position if parent-linked and in_progress
    Portal->>Portal: move marker only
  end
  Driver->>API: POST end
  API->>DB: status=ended, endedAt=now
  Parent->>Live: 204 / {status:"none"}
  Portal->>Portal: hide map, "Bus hasn't started yet."
```

Driver UI (`app/(dashboard)/transportation/my-roster/page.tsx`):

- Per vehicle card: **Start trip** if no `in_progress` trip and user can `transport:trip` or `transport:write`.
- While in progress: status chip, last ping age, **End trip**. `navigator.geolocation.watchPosition` (`enableHighAccuracy: true`, `maximumAge: 5000`, `timeout: 15000`) POSTs every 10–15s (client-side throttle even if the watch fires more often). Pause when `document.visibilityState !== "visible"`.
- Reuse the staff-attendance geolocation error pattern if permission is denied.
- End trip: clear watch, POST end, hide local "live" affordance.

Parent UI (`app/(dashboard)/parent-portal/transport/page.tsx`):

- Keep the three static cards.
- If `assigned && vehicle && trip.status === "in_progress"` and last ping age ≤ 2 minutes: show the map (one load), blue polyline from trip snapshot, moving bus marker.
- If in progress but last ping age > 2 minutes: keep last marker, banner **"Signal lost"**.
- If no in-progress trip: **"Bus hasn't started yet."** No map load.
- Child switcher already exists; refetch live query on child change. Switching children must **not** remount `APIProvider` if both children share the page — swap markers/polyline data only.

Storage: last fix only. No `TransportTripPing` table in v1.

### Auto-assign and assignment changes

Today (`autoAssignVehicles`):

```js
const vehicles = await prisma.vehicle.findMany({
  where: { tenantId, status: "active" },
  ...
});
// then greedy: prefer last vehicle used for this pickupPointId, else any with seats
```

After:

1. Load active `TransportRouteStop` → `routeId` for each unassigned row's `pickupPointId`.
2. Candidate vehicles = active vehicles on that route (`TransportRouteVehicle`) with remaining seats.
3. If the pickup is on **no** route: skip the student (do not silently use a random bus). Include them in the leftover count with reason `pickup_not_on_route`.
4. Keep same-pickup affinity (`lastVehicleForPoint`).

`createTransportAssignment` / `updateTransportAssignment`: if `vehicleId` is set, assert that vehicle is on a route that contains `pickupPointId`. Empty `vehicleId` remains valid (auto-assign later). Seat check (`assertVehicleHasSeat`) stays.

Assignment create UI (`app/(dashboard)/transportation/assignments/create/page.tsx`): filter the vehicle `<Select>` to vehicles on the route of the chosen pickup; show "No route for this pickup" helper.

### Suggested-stop algorithm (server)

Reuse `haversineDistance` (already in `transportation.service.js`, Earth radius 6371 km):

```js
export function suggestNextStops({ lastLat, lastLng, unusedPoints, take = 3 }) {
  return unusedPoints
    .map((p) => ({
      ...p,
      distanceKm: Math.round(haversineDistance(lastLat, lastLng, p.latitude, p.longitude) * 1000) / 1000,
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, take);
}

export function farStopWarning({ chosenKm, nearestKm }) {
  if (nearestKm == null) return null;
  const extra = chosenKm - nearestKm;
  if (chosenKm >= 2 * nearestKm || extra >= 1) {
    return { nearestKm, chosenKm, extraKm: extra };
  }
  return null;
}
```

"Unused" = active pickup points with no `TransportRouteStop` row. Start location is not excluded unless it is also a pickup used as a stop on another route.

---

## API / Interface Changes

All new routes follow `app/api/transportation/*/route.ts` → `Guard.action` → `invokeBackendController`. Response shape stays `responseHandler` (`{ status, data, message }`).

### Routes (ops)

| Method | Path | Guard | Handler |
| --- | --- | --- | --- |
| `GET` | `/api/transportation/routes` | `transport:read` | `getAllRoutes` |
| `POST` | `/api/transportation/routes` | `transport:write` | `createRoute` |
| `GET` | `/api/transportation/routes/[id]` | `transport:read` | `getRouteById` (stops + vehicles + demand) |
| `PUT` | `/api/transportation/routes/[id]` | `transport:write` | `updateRoute` (name, status, start) |
| `DELETE` | `/api/transportation/routes/[id]` | `transport:write` | `deleteRoute` (block if in-progress trip) |
| `GET` | `/api/transportation/routes/[id]/suggestions` | `transport:read` | `suggestNextStops` |
| `POST` | `/api/transportation/routes/[id]/preview-hop` | `transport:write` | `previewHop` (Google, no persist) |
| `POST` | `/api/transportation/routes/[id]/stops` | `transport:write` | `addStop` (Google + persist) |
| `DELETE` | `/api/transportation/routes/[id]/stops/[stopId]` | `transport:write` | `removeStop` (resequence, drop hop cache) |
| `POST` | `/api/transportation/routes/[id]/vehicles` | `transport:write` | `attachVehicle` |
| `DELETE` | `/api/transportation/routes/[id]/vehicles/[vehicleId]` | `transport:write` | `detachVehicle` (block if trip in progress) |

`GET /api/transportation/pickup-points` response gains optional `route: { id, name } | null` so the builder can disable already-routed stops without N+1.

### Trips (driver)

| Method | Path | Guard | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/transportation/vehicles/[id]/trips` | `transport:trip` **or** `transport:write` | Start. 409 if one already `in_progress`. Scope to allowed vehicle IDs. |
| `GET` | `/api/transportation/vehicles/[id]/trips/current` | `transport:read` | Driver/ops view. |
| `POST` | `/api/transportation/vehicles/[id]/trips/current/ping` | `transport:trip` **or** `transport:write` | Body `{ latitude, longitude, accuracy? }`. 409 if no active trip. Min interval 8s server-side. |
| `POST` | `/api/transportation/vehicles/[id]/trips/current/end` | `transport:trip` **or** `transport:write` | Sets `endedAt`. |

`Guard.action` takes a single code today. Implement `Guard.anyAction(req, ['transport:write', 'transport:trip'])` next to `hasAnyPermission` in `engine.js`, or call `hasPermission` twice inside a thin trip-route helper. Do **not** give Drivers `transport:write`.

`getMyRoster` payload grows:

```ts
currentTrip: null | {
  id: string
  status: "in_progress"
  startedAt: string
  lastLatitude: number | null
  lastLongitude: number | null
  lastPingAt: string | null
}
route: null | { id: string; name: string }
```

### Parent

| Method | Path | Guard |
| --- | --- | --- |
| `GET` | `/api/parent/transport` | `parent-portal:access` (existing; extend payload) |
| `GET` | `/api/parent/transport/live?enrollmentId=` | `parent-portal:access` |

Extend `getMyChildrenTransport` with:

```ts
trip: null | {
  status: "in_progress"
  startedAt: string
  lastPingAt: string | null
  signal: "live" | "lost" | "none"
}
```

`GET .../live` returns the moving bits so the static children query can keep `staleTime: 5 * 60 * 1000`:

```ts
{
  enrollmentId: string
  vehicleId: string
  status: "in_progress" | "none"
  signal: "live" | "lost" | "none"
  latitude: number | null
  longitude: number | null
  lastPingAt: string | null
  encodedPolyline: string | null
  updatedAt: string
}
```

Authorization: enrollment must belong to a student linked to `req.user` via `StudentParent` (same join `getMyChildrenTransport` already uses). Never return other students, driver phone, or the full roster.

### Client additions

`lib/api/transportation.ts` / `hooks/use-transportation.ts`: `useRoutes`, `useRoute`, `useCreateRoute`, `useAddRouteStop`, `usePreviewHop`, `useAttachRouteVehicle`, `useStartTrip`, `usePingTrip`, `useEndTrip`, `useCurrentTrip`.

`lib/api/parents.ts` / `hooks/use-parent-portal.ts`: `getMyChildTransportLive(enrollmentId)`, `useChildTransportLive(enrollmentId)` with `refetchInterval` 12_000 when `status === "in_progress"` and the tab is visible (`document.visibilityState`).

### Nav / RBAC map

- `hooks/use-nav-groups.ts` Transportation items: add `{ title: "Routes", href: "/transportation/routes", icon: Route, permission: "transport:read" }`. Keep Assignments icon or switch it to `Users`.
- `app/(dashboard)/transportation/page.tsx` module cards: add Routes.
- `lib/rbac/route-permissions.ts`: `/transportation/routes` → view `transport:read`, mutate `transport:write`.
- `docs/rbac-api-map.md` / `.json`: regenerate or hand-edit the new paths.
- `lib/backend/rbac/permissions.js` + `seed-roles.js`: add `transport:trip` (`module: transport`, `action: trip`, `scope: null`, description: "Start, update, and end trips on assigned vehicles"). Driver role gains it. Bump `DEFAULT_ROLE_SEED_VERSION` to **4**.

---

## Data Model Changes

Add to `prisma/schema.prisma`. Follow existing composite identity (`@@unique([id, tenantId])`) and composite FKs. Wire new arrays onto `Tenant`, `Vehicle`, and `PickupPoint`.

```prisma
enum TransportRouteStatus {
  draft
  active
  inactive
}

enum TransportTripStatus {
  in_progress
  ended
}

enum TransportTripDirection {
  pickup
  drop
}

model TransportRoute {
  id                 String               @id @default(uuid())
  tenantId           String
  name               String
  status             TransportRouteStatus @default(draft)
  startName          String
  startAddress       String?
  startLatitude      Float
  startLongitude     Float
  startPickupPointId String?
  encodedPolyline    String?              @db.Text
  distanceMeters     Int?
  durationSeconds    Int?

  createdById String?
  updatedById String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  tenant           Tenant                   @relation(fields: [tenantId], references: [id], onDelete: Cascade, onUpdate: Cascade)
  startPickupPoint PickupPoint?             @relation("RouteStartPickup", fields: [startPickupPointId, tenantId], references: [id, tenantId], onDelete: SetNull, onUpdate: Cascade)
  stops            TransportRouteStop[]
  vehicles         TransportRouteVehicle[]
  trips            TransportTrip[]

  @@unique([tenantId, name], name: "uniqueTransportRouteNamePerTenant")
  @@unique([id, tenantId], name: "transport_route_tenant_identity")
  @@index([tenantId])
  @@index([tenantId, status])
  @@map("transport_routes")
}

model TransportRouteStop {
  id              String  @id @default(uuid())
  tenantId        String
  routeId         String
  pickupPointId   String
  sequence        Int
  encodedPolyline String? @db.Text
  distanceMeters  Int?
  durationSeconds Int?
  isRoutable      Boolean @default(true)

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  tenant      Tenant         @relation(fields: [tenantId], references: [id], onDelete: Cascade, onUpdate: Cascade)
  route       TransportRoute @relation(fields: [routeId, tenantId], references: [id, tenantId], onDelete: Cascade, onUpdate: Cascade)
  pickupPoint PickupPoint    @relation(fields: [pickupPointId, tenantId], references: [id, tenantId], onDelete: Restrict, onUpdate: Cascade)

  @@unique([tenantId, pickupPointId], name: "uniquePickupPointOnOneRoute")
  @@unique([tenantId, routeId, sequence], name: "uniqueStopSequencePerRoute")
  @@unique([id, tenantId], name: "transport_route_stop_tenant_identity")
  @@index([tenantId, routeId])
  @@map("transport_route_stops")
}

model TransportRouteVehicle {
  id        String   @id @default(uuid())
  tenantId  String
  routeId   String
  vehicleId String
  createdAt DateTime @default(now())

  tenant  Tenant         @relation(fields: [tenantId], references: [id], onDelete: Cascade, onUpdate: Cascade)
  route   TransportRoute @relation(fields: [routeId, tenantId], references: [id, tenantId], onDelete: Cascade, onUpdate: Cascade)
  vehicle Vehicle        @relation(fields: [vehicleId, tenantId], references: [id, tenantId], onDelete: Cascade, onUpdate: Cascade)

  @@unique([tenantId, vehicleId], name: "uniqueVehicleOnOneRoute")
  @@unique([tenantId, routeId, vehicleId], name: "uniqueRouteVehicle")
  @@unique([id, tenantId], name: "transport_route_vehicle_tenant_identity")
  @@index([tenantId, routeId])
  @@map("transport_route_vehicles")
}

model TransportTrip {
  id              String                  @id @default(uuid())
  tenantId        String
  vehicleId       String
  routeId         String?
  driverId        String?
  status          TransportTripStatus     @default(in_progress)
  direction       TransportTripDirection  @default(pickup)
  startedAt       DateTime                @default(now())
  endedAt         DateTime?
  lastLatitude    Float?
  lastLongitude   Float?
  lastAccuracyM   Float?
  lastPingAt      DateTime?
  encodedPolyline String?                 @db.Text

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  tenant  Tenant          @relation(fields: [tenantId], references: [id], onDelete: Cascade, onUpdate: Cascade)
  vehicle Vehicle         @relation(fields: [vehicleId, tenantId], references: [id, tenantId], onDelete: Restrict, onUpdate: Cascade)
  route   TransportRoute? @relation(fields: [routeId, tenantId], references: [id, tenantId], onDelete: SetNull, onUpdate: Cascade)
  driver  Teacher?        @relation(fields: [driverId, tenantId], references: [id, tenantId], onDelete: SetNull, onUpdate: Cascade)

  @@unique([id, tenantId], name: "transport_trip_tenant_identity")
  @@index([tenantId, vehicleId, status])
  @@index([tenantId, status])
  @@map("transport_trips")
}
```

**Partial unique (one in-progress trip per vehicle):** Prisma cannot express `UNIQUE (tenantId, vehicleId) WHERE status = 'in_progress'`. Add it in the migration SQL:

```sql
CREATE UNIQUE INDEX "one_in_progress_trip_per_vehicle"
  ON "transport_trips" ("tenantId", "vehicleId")
  WHERE "status" = 'in_progress';
```

Also add the inverse relations on `Tenant`, `Vehicle`, `PickupPoint` (`routeStops TransportRouteStop[]`, `routeStarts TransportRoute[] @relation("RouteStartPickup")`), and `Teacher` (`transportTrips TransportTrip[]`). `Teacher` already has `VehicleDriverAssignment`; adding trips is consistent.

`StudentTransportAssignment` does **not** gain `routeId`. Route is implied by pickup point. This avoids denormalization drift when a stop is moved (it cannot be moved to another route without deleting the stop row first).

### Migration strategy

1. New migration `YYYYMMDDHHMMSS_transport_routes_and_trips` (see `prisma/migrations/` naming). Additive only — existing five tables unchanged.
2. Tenant build already runs `prisma migrate deploy` (`docs/vercel-deployment.md`, `scripts/vercel-build.mjs`). Company project sets `SKIP_PRISMA_MIGRATE=1`; tenant applies.
3. Backfill: none. Existing assignments keep working with `vehicleId` set and `routeId` absent. Auto-assign **behavior change** is flag-gated (`TRANSPORT_ROUTES_ENABLED`):
   - flag off: current "any bus with a seat" algorithm (rollback-safe).
   - flag on: route-scoped algorithm. Unrouted pickups are left unassigned.
4. Deleting a pickup point stays `onDelete: Restrict` from both `StudentTransportAssignment` and `TransportRouteStop`. Ops must remove the stop (or assignment) first — same as today for assignments.

### Storage estimates (order of magnitude)

| Row | Size | School of 8 routes × 15 stops, 8 buses, 2 trips/day × 22 days |
| --- | --- | --- |
| `transport_routes` | ~1 KB + polyline ~5–20 KB | ~8 rows, &lt; 200 KB |
| `transport_route_stops` | polyline ~2–8 KB each | ~120 rows, &lt; 1 MB |
| `transport_trips` | last fix + snapshot polyline | ~350 rows/month, &lt; 5 MB |
| Ping history | — | **0** in v1 |

---

## Alternatives Considered

### 1. `routeId` on `Vehicle` instead of a pool table

Treat each bus as its own route. Simpler schema, matches how some schools talk ("Bus 01 route").

**Rejected.** Product wants a **pool** (0..N) and demand that is independent of how many buses exist yet. Two 40-seat buses can share one 70-student corridor. A join table (`TransportRouteVehicle`) models that; a required `Vehicle.routeId` cannot.

### 2. Client-side Directions / Routes calls from Maps JS

Use `google.maps.DirectionsService` or a browser Routes key. Fewer backend endpoints.

**Rejected.** The Routes key would ship to every parent device. Cost and quota abuse (a parent tab looping Directions) would be unbounded. Product explicitly requires backend routing and a referrer-restricted Maps JS key.

### 3. WebSocket / SSE live location

Lower parent-poll load, snappier marker.

**Rejected for v1.** Vercel serverless has no sticky socket process. A Redis/Ably dependency is out of scope. Polling at 12s on a visible tab is enough for a school bus. Revisit if a typical morning exceeds ~50k parent-live hits (see Observability).

### 4. Mapbox / OSM / Mappls

Cheaper tiles or better India POI in some cities.

**Rejected.** Product decision: Google Maps Platform only.

---

## Security & Privacy Considerations

### Threat model

| Threat | Severity | Mitigation |
| --- | --- | --- |
| Routes API key stolen from the bundle | **High** | Key lives only in `GOOGLE_MAPS_SERVER_KEY`. Never `NEXT_PUBLIC_`. Restrict GCP key to **Routes API** only. No IP restrict on Vercel (egress IPs change). |
| Browser Maps key used for Routes / Places quota drain | **High** | Restrict `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY` to **Maps JavaScript API** + HTTP referrers of tenant domains (`https://*.edzul.app/*` or the school's `Tenant.domain`). |
| Parent A polls vehicle of child B | **High** | `GET /parent/transport/live` joins `StudentParent` for `req.user`. 404 on mismatch (do not leak existence). |
| Driver pings a vehicle they are not assigned to | **High** | `ScopeResolver.getAllowedTransport` (already used in the controller). Drivers resolve to `getDriverVehicleIds`. |
| Forged lat/lng (bus "teleports") | **Medium** | Validate finite numbers and ranges (reuse `parseRequiredCoordinate` limits). Optional v1.1: reject jumps &gt; 5 km in 15s. Do not expose raw pings to other tenants (`tenantId` on every query). |
| Stale trip left `in_progress` overnight | **Medium** | Nightly job or start-trip rule: auto-end trips with `lastPingAt` older than 6 hours (or `startedAt` older than 6 hours if never pinged). Document as ops-safe. |
| Company user hits transport APIs | **Low** (already closed) | `company-boundary` + entitlements. |
| Live map leaks other students on the bus | **Medium** | Parent live payload is vehicle position + polyline only. No roster. |
| GPS while trip ended | **Low** | Ping returns 409; client must clear `watchPosition` on end and on 409. |

### Auth

- Ops routes: existing `transport:read` / `transport:write` / `transport:assign`.
- Driver trip mutate: `transport:trip` or `transport:write`, plus vehicle scope.
- Parent: `parent-portal:access` only, plus child link.

### Data handling

- Coordinates are operational, not special-category PII, but they track a named adult's phone. Retain ended trips for 30 days then null `lastLatitude`/`lastLongitude` (keep `startedAt`/`endedAt` for audit) — implement as a follow-up job if legal asks; v1 keeps rows.
- Do not send Google the student list, names, or phone numbers. Routes payloads are two lat/lngs.
- Log route/trip ids, never full polylines at `info` (they are large).

### Key placement (Vercel)

| Variable | Tenant project | Company project |
| --- | --- | --- |
| `GOOGLE_MAPS_SERVER_KEY` | Yes | **Do not set** |
| `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY` | Yes | **Do not set** |
| `TRANSPORT_ROUTES_ENABLED` | Yes when rolling out | Unset / false |
| `TRANSPORT_LIVE_TRACKING_ENABLED` | Yes after routes | Unset / false |

---

## Observability

Follow existing `logger` usage in `transportation.controller.js` (`logger.error("Error creating vehicle category:", error)`). Add a small structured helper so we can grep:

```js
logger.info("transport.routes.compute_hop", {
  tenantId, routeId, from: "stop|start", toPickupPointId,
  ok, distanceMeters, durationMs: elapsed, googleStatus,
});
logger.info("transport.trips.ping", { tenantId, vehicleId, tripId, ageSec });
```

### Metrics (log-derived in v1; no new vendor)

| Name | What | Alert |
| --- | --- | --- |
| `transport.routes.compute_hop` count / error rate | Google failures | &gt; 10% errors in 15 min |
| `transport.routes.compute_hop` latency | p95 of server call | p95 &gt; 3s |
| `transport.trips.active` | in_progress rows | — |
| `transport.trips.stale` | in_progress and `lastPingAt` &gt; 2 min | page ops if a trip stays stale &gt; 30 min during school hours |
| `transport.parent.live` QPS | parent poll volume | &gt; 20 rps sustained (revisit poll interval) |
| `transport.trips.ping` 429/409 rate | clients not stopping | investigate driver UI |

### Logging rules

- Never log API keys or Authorization headers.
- On Google non-OK: log status + `error.message` only.
- Feature-flag short-circuit: log once per process at debug, not per request.

### Alerting

Reuse Winston file logs (`backend/logs/`) locally. In production, Vercel function logs + a saved search on `transport.routes.compute_hop` errors. No new PagerDuty in v1.

---

## Rollout Plan

### Flags

Add `lib/transport/feature-flags.js` (and a tiny `lib/transport/feature-flags.ts` re-export if the client needs types):

```js
export function isTransportRoutesEnabled() {
  return process.env.TRANSPORT_ROUTES_ENABLED === "true";
}
export function isTransportLiveTrackingEnabled() {
  return (
    isTransportRoutesEnabled() &&
    process.env.TRANSPORT_LIVE_TRACKING_ENABLED === "true"
  );
}
export function publicTransportFlags() {
  return {
    routes: process.env.NEXT_PUBLIC_TRANSPORT_ROUTES_ENABLED === "true",
    live: process.env.NEXT_PUBLIC_TRANSPORT_LIVE_TRACKING_ENABLED === "true",
    mapsKeyPresent: Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY),
  };
}
```

UI hides Routes nav and Start-trip when the matching `NEXT_PUBLIC_*` flag is false. API returns 404 `{ code: "FEATURE_DISABLED" }` when the server flag is false (do not 403 — that looks like RBAC).

Live tracking requires routes (a trip copies the route polyline).

### Stages

1. **Migrate** on tenant (tables empty). Flags off. No UX change. Auto-assign unchanged.
2. **Internal ops** (`TRANSPORT_ROUTES_ENABLED=true` on a staging school). Build 1–2 routes. Verify Google hop + blue line. Assignment form filters vehicles. Auto-assign route-scoped on that tenant only (env is process-wide — use a staging project or accept that all tenants on that deployment see it).
3. **All entitled tenants, routes only.** Teach Transport Managers. Pickup uniqueness will surprise schools that conceptually share a stop across corridors — document the workaround (duplicate pickup names are already forbidden; they must split "Main Gate North" / "Main Gate South" or accept one route).
4. **Live tracking** (`TRANSPORT_LIVE_TRACKING_ENABLED=true`). One driver, one parent test account, then all drivers.
5. Optional later: `bus_started` notification, ETA.

There is no per-tenant flag table in v1 (env is global to the tenant Vercel project). If we need per-school kill switches before stage 4, add a `TenantModuleEntitlement` metadata JSON or a `transport_live` sub-key — call that out as an open question.

### Rollback

| Stage | Rollback |
| --- | --- |
| Flags on | Set flags `false`, redeploy. Old assignment/auto-assign paths remain. Map UIs hide. In-progress trips stay in DB but are invisible. |
| Bad Google key | Flag routes off; hop add fails closed (do not persist a stop without a polyline). |
| Migration | Forward-only. Do not drop tables in a panic; unused tables are inert. |
| Auto-assign too strict | Flag off restores "any seat" immediately. |

### Load sketch (one morning, 200 parents, 8 buses, 90 min)

| Traffic | Estimate |
| --- | --- |
| Driver pings (15s) | 8 × 360 ≈ **2.9k** POSTs |
| Parent live (15s, all watching whole trip) | 200 × 360 = **72k** GETs — **worst case** |
| Visible-tab + "no trip" poll 45s | typically **10–25k** GETs |
| Google Dynamic Maps | ≤ 200 parent + ~10 ops = **&lt; 250** (≪ 70k free) |
| Google Compute Routes | 0 during the trip if polyline was cached |

Parent live handler must be a single indexed read (`transport_trips` by `vehicleId` + `in_progress`) plus the parent-child authorization query. No Google, no joins to the full roster.

---

## Environment variables

Document in `.env.example` and `docs/vercel-deployment.md` (tenant project only):

```bash
# Google Maps Platform — tenant Vercel project only. Never set on company.
# Server: Routes API only (no browser, no IP restrict on Vercel).
GOOGLE_MAPS_SERVER_KEY=

# Browser: Maps JavaScript API + HTTP referrer restrict to tenant domains.
NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY=

# Feature flags (string "true" to enable). Live requires routes.
TRANSPORT_ROUTES_ENABLED=false
TRANSPORT_LIVE_TRACKING_ENABLED=false
NEXT_PUBLIC_TRANSPORT_ROUTES_ENABLED=false
NEXT_PUBLIC_TRANSPORT_LIVE_TRACKING_ENABLED=false
```

Do not reuse `GOOGLE_CLOUD_PROJECT_ID` / GCS service-account JSON for Maps. Maps uses API keys, not the upload service account in `config/google-service-key.json`.

---

## Risks

| Risk | Severity | Mitigation |
| --- | --- | --- |
| Auto-assign behavior change leaves students unassigned after flag-on | **High** | Flag-gate the new algorithm. UI copy on auto-assign result already returns leftover counts; add `pickup_not_on_route`. |
| Pickup-point exclusivity vs shared school gate | **High** | Start is not a stop. Document that a *stop* cannot sit on two corridors. |
| Vercel + IP-restricted server key = 100% Google 403 | **High** | Restrict server key by API, not IP. Call this out in vercel-deployment.md. |
| Parent poll storm (72k req / morning) | **Medium** | Visibility API, 12s interval, tiny JSON, index on `(tenantId, vehicleId, status)`. Raise interval if QPS alerts. |
| Driver role missing new permission on existing tenants | **Medium** | Bump `DEFAULT_ROLE_SEED_VERSION` to 4; startup catch-up already refreshes stale tenants (`STARTUP_REFRESH_DEFAULT_ROLES`). |
| Maps JS script blocked / key missing | **Low** | Fallback UI, no crash. |
| Google "no route" on a real dirt access road | **Medium** | v1 blocks add. Open question whether to allow an override. |
| Ended trip leftover `watchPosition` | **Low** | Clear on end, on unmount, and on 409. |
| Two drivers start two trips on one bus | **Low** | Partial unique index + 409. |

---

## Open Questions

1. **Per-tenant live-tracking kill switch** vs process-wide env? Needed if one school on the shared tenant project must stay dark.
2. **Hard-block vs override** when Google returns no route (gated rural access). Product currently prefers don't add.
3. **Trip direction** (`pickup` / `drop`): show a morning/afternoon toggle on Start trip in v1, or always `pickup` until drop-off routing exists?
4. **Should `transport:write` Drivers never get delay-report?** Today they cannot. Out of scope, but ops may want delay + trip on the same roster card.
5. **Retain last lat/lng on ended trips** for 30 days vs null immediately at end (privacy).
6. **School default map center** — add optional `Tenant.contactAddress.lat/lng` later, or keep "first pickup / India"?
7. **v1.1 ETA** (`computeRoutes` bus → child's pickup, traffic-unaware) and `bus_started` push — confirm copy and cooldown with comms (existing `bus_delayed` cooldown is 30 min).

---

## References

- Prisma transport models: `prisma/schema.prisma` (`VehicleCategory` … `StudentTransportAssignment`)
- Service / controller: `lib/backend/modules/transportation/transportation.service.js`, `transportation.controller.js`, `transport-notifications.js`
- API surface: `app/api/transportation/**`, `app/api/parent/transport/route.ts`
- Client: `lib/api/transportation.ts`, `hooks/use-transportation.ts`, `lib/api/parents.ts`, `hooks/use-parent-portal.ts`
- Parent UI: `app/(dashboard)/parent-portal/transport/page.tsx`
- Driver UI: `app/(dashboard)/transportation/my-roster/page.tsx`
- Pickup create (typed coords): `app/(dashboard)/transportation/pickup-points/create/page.tsx`, `lib/transport/form-options.ts`
- Assignment create: `app/(dashboard)/transportation/assignments/create/page.tsx`
- RBAC: `lib/backend/rbac/permissions.js`, `engine.js`, `guards.js`, `scope-resolver.js` (`getAllowedTransport`), `seed-roles.js`, `seed-version.js`
- Product module: `lib/modules/product-modules.js` (`transport`)
- Entitlements: `lib/backend/modules/entitlements/entitlements.service.js`
- Company boundary: `docs/company-vs-tenant.md`, `lib/backend/auth/company-boundary.js`
- Notifications: `docs/notifications/event-catalog.md`, `NOTIFICATION_EVENTS.TRANSPORT_BUS_DELAYED`
- Deploy / env: `docs/vercel-deployment.md`, `.env.example`, `docs/deployments.md`
- Staff GPS precedent: `app/(dashboard)/staff-attendance/page.tsx`
- Google: [Compute Routes](https://developers.google.com/maps/documentation/routes/reference/rest/v2/TopLevel/computeRoutes), [India price list](https://developers.google.com/maps/billing-and-pricing/pricing-india) (Dynamic Maps / Compute Routes Essentials: 70k free)
- Related internal design style: `docs/store-module-design.md`, `docs/zai-mcp-redesign.md`

---

## PR Plan

Four stacked PRs (compacted from the original nine). Flags default off so `prod` tenant does not expose unfinished UX.

### PR 1 — Foundation: schema, flags, Google client, RBAC

- **Title:** `feat(transport): routes schema, Google client, and driver trip permission`
- **Files/components affected:** `prisma/schema.prisma`, `prisma/migrations/<ts>_transport_routes_and_trips/migration.sql`, `lib/transport/feature-flags.js`, `lib/backend/modules/transportation/google-routes.client.js`, `.env.example`, `docs/vercel-deployment.md`, `lib/backend/rbac/permissions.js`, `lib/backend/rbac/seed-roles.js`, `lib/backend/rbac/seed-version.js`, `docs/rbac-api-map.md`, `docs/rbac-api-map.json`, `docs/transport-google-maps-integration.md`
- **Dependencies:** none
- **Description:** Additive Prisma models (`TransportRoute`, `TransportRouteStop`, `TransportRouteVehicle`, `TransportTrip`) plus partial unique index for one in-progress trip per vehicle. Flag helpers and `computeDriveHop` Google Routes client. `transport:trip` on Driver and `DEFAULT_ROLE_SEED_VERSION = 4`. Env docs. No HTTP routes or UI.

### PR 2 — Route APIs and route-aware assignment

- **Title:** `feat(transport): route CRUD APIs and route-scoped vehicle assign`
- **Files/components affected:** `lib/backend/modules/transportation/transportation.service.js`, `lib/backend/modules/transportation/transportation.controller.js`, `app/api/transportation/routes/**/route.ts`, `lib/api/transportation.ts`, `hooks/use-transportation.ts`, `app/(dashboard)/transportation/assignments/create/page.tsx`, `app/(dashboard)/transportation/assignments/[id]/edit/page.tsx`
- **Dependencies:** PR 1
- **Description:** Full route/stop/vehicle-pool API behind `TRANSPORT_ROUTES_ENABLED`. Suggestions, `previewHop` / `addStop` via Google client, far-warn payload. Pickup list includes `route`. Flag on → auto-assign and manual assign only use vehicles on the pickup's route. Flag off → legacy any-seat behavior.

### PR 3 — Route builder UI with Google Map

- **Title:** `feat(transport): route builder with Google Map and blue path`
- **Files/components affected:** `package.json`, `pnpm-lock.yaml`, `components/transportation/maps/transport-map.tsx`, `app/(dashboard)/transportation/routes/**`, `hooks/use-nav-groups.ts`, `app/(dashboard)/transportation/page.tsx`, `lib/rbac/route-permissions.ts`, `lib/dashboard/module-cards.ts`
- **Dependencies:** PR 2
- **Description:** Add `@vis.gl/react-google-maps`. Routes list + create/edit: name → start (search or map click) → next-stop suggestions (3 nearest + km) → search → far-stop dialog → already-routed disabled. One `APIProvider` per visit; draw stored polyline. Vehicle pool attach/detach + demand readout. Hidden unless `NEXT_PUBLIC_TRANSPORT_ROUTES_ENABLED=true`.

### PR 4 — Live trips, parent map, and docs

- **Title:** `feat(transport): driver trips, parent live map, and rollout docs`
- **Files/components affected:** `lib/backend/modules/transportation/transport-trips.service.js`, `transportation.controller.js`, `app/api/transportation/vehicles/[id]/trips/**`, `app/(dashboard)/transportation/my-roster/page.tsx`, `hooks/use-transportation.ts`, `lib/backend/rbac/engine.js` or guards (`Guard.anyAction`), `lib/backend/modules/parents/parents.service.js`, `app/api/parent/transport/live/route.ts`, `lib/api/parents.ts`, `hooks/use-parent-portal.ts`, `app/(dashboard)/parent-portal/transport/page.tsx`, `components/transportation/maps/transport-map.tsx`, `docs/transport-google-maps-integration.md`, `docs/notifications/event-catalog.md`
- **Dependencies:** PR 3
- **Description:** Driver start / ping / end trip (`TRANSPORT_LIVE_TRACKING_ENABLED`). Copy route polyline; `watchPosition` throttled POST. Parent live poll: "Bus hasn't started yet" / map / "Signal lost". One map load; 12s poll when visible. Catalog-only `bus_started` (do not fire). Align deploy docs.

Each PR stays mergeable with flags defaulting to off.
