# Shared TypeScript Types (`shared/types/`)

## Purpose
This directory documents shared TypeScript type contracts, API request/response payloads, and domain DTOs used across TripPlanner 2.0.

## Runtime Location
The active TypeScript type declarations are located at **`src/types/`** and imported via `@/types`:
- `src/types/api.ts`: API JSON response envelopes (`ApiResponse<T>`, `ApiErrorResponse`).
- `src/types/geo.ts`: Geographic search options, normalized places, and discovery parameters.
- `src/types/images.ts`: Destination photo metadata, attribution objects, and image search queries.
- `src/types/index.ts`: Unified re-export barrel.
