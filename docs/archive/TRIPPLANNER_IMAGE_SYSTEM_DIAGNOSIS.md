# TripPlanner 2.0 – Destination Photography Diagnosis & Architecture Report

## 1. Root-Cause Diagnosis (Why Gradient Placeholders Appeared)

1. **`src/lib/geo/providers/openTravelProvider.ts` (`searchPlaces()`):** Every Photon and Open-Meteo geocoding result returned by `/api/geo/search` returned `imageUrl: null`. Direct search cards therefore never received a photo URL.
2. **`src/lib/geo/providers/openTravelProvider.ts` (`discoverPlaces()`):** Photon category queries (`food`, `lodging`, `tourism`) also returned `imageUrl: null`, and Wikipedia `geosearch` only returned a single lead `pageimage` for nearby articles—skipping towns, villages, or multi-photo galleries.
3. **`src/lib/geo/providers/geoapifyProvider.ts` & `googlePlacesProvider.ts`:** Both commercial adapters previously emitted `imageUrl: null`.
4. **`public/js/destinations.js` & `public/search.html`:** When `place.imageUrl` was `null`, `buildMediaFallbackNode()` overlaid raw latitude/longitude text over a blue CSS gradient background (`.dest-card-media`).

---

## 2. Solution Implemented (`src/lib/images/` & `/api/geo/images`)

- **Multi-Source Verified Photography Pipeline (`src/lib/images/`):**
  1. `WikipediaImageProvider`: Searches Wikipedia using full place identity (`placeName`, `city`, `region`, `country`), checks title token match & optional geographic distance (`<= 80km`) to reject false homonyms, and extracts both lead `PageImages` and verified article Commons photographs.
  2. `WikimediaCommonsProvider`: Searches Wikimedia Commons (`gsrnamespace=6`) with `extmetadata` (`Artist`, `LicenseShortName`, `LicenseUrl`, `ImageDescription`) and strict filename/MIME filters (excluding SVG maps, flags, diagrams, logos, coats of arms, and low-resolution icons).
  3. `OpenverseProvider`: Queries Openverse openly licensed photos with destination token verification.
  4. Bounded 30-minute result cache + 2-minute failure cooldown per provider (`resolveDestinationImages`, `enrichPlacesWithPrimaryImages`).
- **API & Frontend Integration:**
  - `GET /api/geo/images`: Serves full multi-photo destination galleries with author attribution, license, source links, and match quality.
  - `searchGlobalPlaces` & `discoverGlobalPlaces`: Automatically enrich cards with verified non-duplicate `imageUrl`, `imageAttribution`, `imageLicense`, and `imageSource`.
  - **UI Upgrade (`public/search.html`, `public/js/destinations.js`):** 16:10 photographic card headers with hover zoom, gradient overlay for destination name & country, interactive Photo Gallery modal (`Prev`/`Next`/keyboard navigation/thumbnails/attribution), shimmer skeletons, transient retry, and clean neutral `"Photo unavailable"` state (no fake images or raw coordinates inside photo slots).
