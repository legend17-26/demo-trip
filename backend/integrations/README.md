# Backend External API Integrations (`backend/integrations/`)

## Purpose
This directory documents the third-party geographic and multimedia API integrations that power destination discovery, autocomplete, place details, and photo galleries in TripPlanner 2.0.

## Implementation Architecture

### 1. Geographic Providers (`src/lib/geo/`)
- **Factory**: `getGeoProvider()` in `src/lib/geo/index.ts` determines active provider based on `GEO_PROVIDER` env variable (`"auto"`, `"geoapify"`, `"google"`, or `"opentravel"`).
- **Geoapify Places API (`src/lib/geo/providers/geoapifyProvider.ts`)**:
  - Primary commercial provider for worldwide attraction discovery and point-of-interest search.
  - Queries `https://api.geoapify.com/v2/places` with category filtering, bounding circle/rect, and radius limits.
  - Uses `GEOAPIFY_API_KEY` stored securely server-side.
- **OpenTravel Fallback (`src/lib/geo/providers/openTravelProvider.ts`)**:
  - Automatic zero-credential fallback provider when commercial API quota is exhausted or key is missing.
- **Google Places Provider (`src/lib/geo/providers/googlePlacesProvider.ts`)**:
  - Optional enterprise provider activated when `GEO_PROVIDER="google"` and `GOOGLE_PLACES_API_KEY` is present.
- **In-Memory TTL Cache (`src/lib/geo/cache.ts`)**:
  - 5-minute memory cache for autocomplete and discovery results to optimize latency and minimize third-party billing.

### 2. Destination Image Discovery Engine (`src/lib/images/`)
- **Providers (`src/lib/images/providers/`)**:
  - `wikimediaCommonsProvider.ts`: Wikimedia Commons API search with CC attribution parsing.
  - `wikipediaImageProvider.ts`: Wikipedia PageImages API with title normalization.
  - `openverseProvider.ts`: Openverse CC-licensed image repository search.
  - `pexelsProvider.ts`: High-resolution photography via Pexels API (`PEXELS_API_KEY`).
- **Query Generator (`src/lib/images/queryGenerator.ts`)**:
  - Automatically synthesizes variations of destination names (with city, region, country, and landmark aliases).
- **Relevance & Attribution Engine (`src/lib/images/relevance.ts`)**:
  - Evaluates keyword matching thresholds, image aspect ratio, resolution sanity, and deduplication.
