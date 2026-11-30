# TripPlanner 2.0 – Worldwide Geographic Provider Audit & Architecture Decision

**Date:** 2026-11-11  
**Scope:** Global Country Explorer, Geographic Search Hierarchy, Place Autocomplete, Discovery & Interactive Mapping

---

## 1. Pre-Upgrade Audit of Existing Integrations

Before building the worldwide geographic system, the codebase was audited:
1. **`public/js/destinations.js`:** Previously relied on a static 37-city dictionary grouped by 5 macro-regions. It could not select arbitrary countries, browse states/provinces/territories, search towns/villages/postal codes, or query real attractions.
2. **`public/map.html` & `public/js/map.js`:** Rendered Leaflet 1.9.4 over OpenStreetMap tiles (`tile.openstreetmap.org`), but markers came from a hardcoded 8-city dictionary (`GLOBAL_CITY_HUBS`) rather than live global geocoding or PostgreSQL records.
3. **`prisma/schema.prisma`:** Already includes `SavedPlaces` (`userId`, `placeName`, `location`, `country`, `latitude`, `longitude`, `category`) alongside `Trips`, `TripDays`, and `Activities`, enabling genuine PostgreSQL persistence of bookmarked and itinerary-selected places without modifying database schema.
4. **Environment Configuration:** Neither `GEOAPIFY_API_KEY` nor `GOOGLE_PLACES_API_KEY` was provisioned yet in `.env`.

---

## 2. Geographic Provider Evaluation Matrix

| Provider | Coverage & Quality | Pricing / Free Tier | Caching & Usage Policy | Fit & Decision |
| :--- | :--- | :--- | :--- | :--- |
| **Google Places API (New)** | Best-in-class global POI coverage, commercial photos, reviews & opening hours. | Pay-as-you-go after monthly credits; requires billing setup; pricey at scale. | **Strict ToS**: Prohibits caching most place fields beyond Place ID. | Supported via **`GooglePlacesGeoProvider`** adapter (`cacheable = false`) when `GOOGLE_PLACES_API_KEY` + `GEO_PROVIDER=google` are enabled. |
| **Geoapify Autocomplete & Places API** | Global OSM-based address, postal code & granular POI categories (`tourism`, `catering`, `natural`, `heritage`). | Free tier: **3,000 credits/day** without billing lock-in. | Cache-friendly for commercial/serverless deployments. | Supported via **`GeoapifyGeoProvider`** and selected automatically in `auto` mode whenever `GEOAPIFY_API_KEY` is configured. |
| **Public OSM Nominatim (`nominatim.openstreetmap.org`)** | Global OSM coverage. | Free, non-commercial. | **Explicitly prohibits** high-volume/interactive user-keystroke autocomplete (`Usage Policy`). | **Rejected** for interactive search/autocomplete per Section 4 rules. |
| **OpenTravel Composite (`country-state-city` + Photon + Open-Meteo + Wikipedia Geosearch)** | **250 ISO 3166 countries**, 5,000+ regions/states, 150,000+ cities, plus live global landmarks, postal codes & real Wikimedia photos/extracts. | **100% zero-key** out of the box, deterministic local ISO country/state/city hierarchy + cacheable API responses. | Photon & Wikimedia/Wikipedia endpoints avoid Nominatim limits; backed by bounded 10-min TTL server cache & client debouncing (`280ms`). | **Selected as default active provider** (`OpenTravelGeoProvider`) until commercial `GEOAPIFY_API_KEY` or `GOOGLE_PLACES_API_KEY` is configured. |

---

## 3. Provider Abstraction Architecture (`src/lib/geo/`)

- **`src/lib/geo/types.ts`:** Unified `NormalizedPlace`, `GeoDiscoverOptions`, `GeoDiscoverResult`, and `GeoProvider` contract.
- **`src/lib/geo/countryDirectory.ts`:** Complete 250-country ISO 3166 directory powered by `country-state-city`, enriched with ISO alpha-3 codes and international aliases (`USA`, `UK`, `Bharat`, `Nippon`, `Deutschland`, `Holland`, etc.), region lookup, and paginated city filtering.
- **`src/lib/geo/providers/`:** Swappable implementations (`OpenTravelGeoProvider`, `GeoapifyGeoProvider`, `GooglePlacesGeoProvider`) selected dynamically by `getGeoProvider()` in `src/lib/geo/index.ts`.
- **`src/lib/geo/cache.ts`:** Bounded 500-entry LRU/TTL cache honoring each provider's `cacheable` policy flag.

---

## 4. API & Frontend Capabilities Delivered

- **Backend APIs:**
  - `GET /api/geo/countries` — Complete 250-country searchable ISO 3166 explorer.
  - `GET /api/geo/countries/[countryCode]/regions` — States/provinces/territories (with direct-city fallback for single-tier nations).
  - `GET /api/geo/cities` — Paginated city/town selector filtered by country/state/query.
  - `GET /api/geo/search` — Real debounced global autocomplete & geocoding (countries, states, cities, villages, postal codes, landmarks).
  - `GET /api/geo/discover` — Category-filtered discovery (`all`, `popular`, `attraction`, `nature`, `beach`, `historical`, `food`, `lodging`) with `offset`/`limit` pagination and real Wikimedia images/summaries.
  - `GET/POST /api/saved-places`, `DELETE /api/saved-places/[placeId]` — Authenticated bookmarking in Supabase PostgreSQL `SavedPlaces`.
- **Frontend Modules:**
  - Worldwide Explorer & Country/Region/City Breadcrumbs + Split Map (`public/search.html`, `public/js/destinations.js`).
  - Multi-Destination Route Builder & Coordinate-Preserving Trip/Day/Activity Planner (`public/planner.html`, `public/js/planner.js`).
  - Global Leaflet Map Explorer with live search, route polylines, saved pins, area discovery, and `fitBounds` (`public/map.html`, `public/js/map.js`).
