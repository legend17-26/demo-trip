# TripPlanner 2.0 – Shared Code & Contracts Documentation

## 1. Overview & Architecture

The `shared/` directory documents contracts, interfaces, data constants, and validation rules that bridge client and server operations.

### Clean Boundaries & Separation of Concerns
1. **Zero Secrets in Shared Code**: No API keys, database credentials, or server-only dependencies (e.g. `@node-rs/argon2`, `@prisma/client`) reside in shared modules.
2. **Type Contracts**: TypeScript interfaces defining API request payloads and standardized JSON responses.
3. **Application Constants**: Centralized definitions for session cookie naming, session duration, and default travel currency.

```
TripPlanner
├── shared/
│   ├── types/                    <-- Shared TypeScript type specifications
│   │   └── README.md
│   ├── constants/                <-- Global constants documentation
│   │   └── README.md
│   ├── utilities/                <-- Shared sanitizers & validation rules
│   │   └── README.md
│   └── SHARED_DOCUMENTATION.md   <-- Master shared code guide
└── src/
    ├── types/                    <-- Server-side TypeScript interfaces
    └── lib/constants.ts          <-- Runtime constants (SESSION_COOKIE_NAME, etc.)
```

---

## 2. API Response Contract

All TripPlanner 2.0 API routes follow a standardized JSON response envelope:

### Success Response (`200 OK` or `201 Created`)
```typescript
interface ApiResponseSuccess<T> {
  success: true;
  data: T;
}
```

### Error Response (`400`, `401`, `403`, `404`, `500`)
```typescript
interface ApiResponseError {
  success: false;
  error: {
    code: string;       // e.g. "VALIDATION_ERROR", "UNAUTHORIZED", "NOT_FOUND"
    message: string;    // Human-readable error description
    details?: any;      // Optional validation details (e.g. Zod issue paths)
  };
}
```

---

## 3. Core Shared Constants (`src/lib/constants.ts`)

| Constant Name | Type | Value | Purpose |
|---|---|---|---|
| `SESSION_COOKIE_NAME` | `string` | `"tp_session"` | Name of the HttpOnly session cookie used across client and server. |
| `SESSION_MAX_AGE_DAYS` | `number` | `7` | Session duration in days. |
| `SESSION_MAX_AGE_SECONDS` | `number` | `604800` | Session lifetime in seconds for cookie `Max-Age` header. |

---

## 4. Shared Data Types (`src/types/`)

- **`api.ts`**: Standard API response wrappers (`ApiResponse<T>`, `ApiErrorResponse`).
- **`geo.ts`**: Geographic types (`NormalizedPlace`, `GeoSearchOptions`, `GeoDiscoverResult`, `AutocompletePlaceDto`).
- **`images.ts`**: Destination image contracts (`DestinationPhoto`, `DestinationImageResult`, `DestinationImageQuery`).
- **`index.ts`**: Unified re-export barrel for server and client type consumption.
