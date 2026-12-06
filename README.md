# travel-app

Simple trip planner: multiple trips, each with journeys (train, plane, bus, car, ferry…), stays and activities/day trips, plus a day-by-day overview and an Interrail guide.

- **Map:** Leaflet (self-hosted in `public/vendor/leaflet`) with OpenStreetMap tiles, loaded only on the Map tab. Places are looked up once via Photon (OpenStreetMap geocoder, journey ends snap to railway stations; ~50 main stations are built in, see `public/stations.js`) and train lines are traced once along real tracks with BRouter's rail profile. Both are stored in the trip.
- **Frontend:** static files in `public/` (plain HTML/CSS/JS, no build step), served from Vercel's CDN.
- **API:** two Vercel Functions, `api/trips.js` and `api/auth.js`.
- **Data:** Neon Postgres, one `trips` table; each trip is a single JSON document, so opening a trip is one request and each save is one request. The table is created automatically on first use. Uses the Neon HTTP driver (no connection pool).

## Environment variables (Vercel)

| Name | Purpose |
|---|---|
| `DATABASE_URL` | Neon connection string (set automatically when Neon is connected in Vercel → Storage) |
| `APP_PASSWORD` | Optional shared password. If unset, the site is open to anyone. |

Interrail reservation data lives in `public/rail.js` (fees as published by Interrail, Dec 2026; indicative).
