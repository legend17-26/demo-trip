# TripPlanner 2.0 – Backend Architecture & Services Documentation

## 1. Architectural Overview

TripPlanner 2.0 uses the Next.js 15 App Router architecture for its server-side execution. All HTTP entry points are implemented as TypeScript route handlers adhering to web standards (`Request`, `Response`, `NextRequest`, `NextResponse`).

### Core Backend Components
- **API Entry Points**: `src/app/api/**/route.ts` (24 HTTP Route Handlers)
- **Domain Business Services**: `src/services/` (10 Decoupled Business Logic Modules)
- **Database Access Layer**: `src/lib/prisma.ts` & Supabase PostgreSQL Client
- **Authentication & Security Guard**: `src/lib/auth.ts`, `src/lib/authGuard.ts`, `src/middleware.ts`
- **Validation Engine**: `src/lib/validation/*.ts` (Zod Schema Validation)
- **Geographic Engine**: `src/lib/geo/` (Geoapify, Google Places, OpenTravel)
- **Image Discovery Engine**: `src/lib/images/` (Wikimedia Commons, Wikipedia, Openverse, Pexels)

```
TripPlanner
├── backend/                       <-- Logical backend documentation & interface hub
│   ├── api/                       <-- Route contracts & endpoint documentation
│   ├── services/                  <-- Service catalog & business logic reference
│   ├── authentication/            <-- Session, cookie & security documentation
│   ├── integrations/              <-- Geo & image discovery provider reference
│   ├── validation/                <-- Schema contracts & validation rules
│   ├── utilities/                 <-- Server utilities, rate limiters & responses
│   └── BACKEND_DOCUMENTATION.md   <-- Master backend architecture guide
└── src/                           <-- Active runtime execution source
    ├── app/api/                   <-- Next.js 15 HTTP Route Handlers (24 routes)
    ├── services/                  <-- Domain business services (10 services)
    └── lib/                       <-- Shared backend engines & database clients
```

---

## 2. Decoupled Business Services (`src/services/`)

To prevent fat API controllers and enable clean unit/integration testing, all database operations and business logic are isolated into dedicated service modules:

| Service File | Domain Entity | Primary Responsibilities |
|---|---|---|
| `tripService.ts` | `Trips` | Trip creation, list user trips, retrieve trip with full day/activity relations, update trip metadata (title, dates, destination), soft/hard deletion, ownership verification. |
| `dayService.ts` | `TripDays` | Create itinerary day, retrieve days with scheduled activities ordered by `dayNumber`, reorder days via transaction batch, update day notes. |
| `activityService.ts` | `Activities` | Create activity in day, patch activity fields (title, timeSlot, cost, location, coordinates), delete activity, verify user ownership through day->trip parent. |
| `budgetService.ts` | `Budgets` | Get trip budget, create or update total budget cap, compute total spent and remaining amount, calculate category percentages. |
| `expenseService.ts` | `Expenses` | Log expense with category tag (Accommodation, Food, Transport, etc.), list expenses by trip, update expense item, delete expense, update budget totals. |
| `profileService.ts` | `UserProfile` | Get user profile with travel preferences, update display name, bio, avatar, and travel style tags. |
| `savedPlaceService.ts` | `SavedPlaces` | Bookmark destination place with geographic coordinates, check if place is saved, remove saved place by ID with user isolation. |
| `sessionService.ts` | `Sessions` | Create session with HMAC token hash, validate session by token, revoke session on logout, purge expired sessions. |
| `userService.ts` | `Users` | Find user by email or username, register user with Argon2id hash, verify password credentials, update password. |
| `index.ts` | *Barrel* | Re-exports all service modules for unified imports across route handlers. |

---

## 3. Authentication & Session Architecture

### A. Password Security (Argon2id)
- **Library**: `@node-rs/argon2`
- **Memory Cost**: 19,456 KiB (19 MiB)
- **Time Cost (Iterations)**: 2
- **Parallelism**: 1 thread
- **Output Length**: 32 bytes

### B. Session Generation & Token Storage
- **Opaque Token**: Generated via `crypto.randomBytes(32).toString('hex')` (64-character hex string).
- **Database Storage**: The raw token is **never** stored in the database. Instead, an HMAC-SHA256 hash is computed using the server-side `SESSION_SECRET`:
  ```typescript
  hashSessionToken(token) = crypto.createHmac("sha256", SESSION_SECRET).update(token).digest("hex")
  ```
- **Session Duration**: 7 days (`SESSION_MAX_AGE_DAYS = 7`, `604,800` seconds).

### C. Cookie Configuration
- **Cookie Name**: `tp_session`
- **Flags**: `HttpOnly; SameSite=Lax; Path=/; Max-Age=604800`
- **Secure Flag**: Automatically enabled on production HTTPS; automatically disabled on `localhost` or `127.0.0.1` plain HTTP to ensure local testing compatibility.

### D. Route Guard (`src/lib/authGuard.ts`)
The `requireAuth(req)` helper extracts the session token from cookies, computes its HMAC hash, queries the database `Sessions` table joined with `Users`, and returns the authenticated user context or throws/returns a 401 Unauthorized response:
```typescript
const auth = await requireAuth(req);
if (!auth.authenticated) {
  return errorResponse("Authentication required", 401, "UNAUTHORIZED");
}
const user = auth.user;
```

---

## 4. Request Validation & Error Handling

All incoming JSON payloads and query parameters are validated using **Zod** schemas before reaching services:
- `src/lib/validation/authSchemas.ts`: Login, registration, password validation.
- `src/lib/validation/tripSchemas.ts`: Trip creation and update bounds.
- `src/lib/validation/daySchemas.ts`: Day number bounds and reorder arrays.
- `src/lib/validation/activitySchemas.ts`: Activity name, time, and coordinates.
- `src/lib/validation/budgetSchemas.ts`: Positive numerical budget caps.
- `src/lib/validation/expenseSchemas.ts`: Category enums and monetary amounts.
- `src/lib/validation/geoSchemas.ts`: Latitude, longitude, radius, and search text.

Standard response builders in `src/lib/apiResponse.ts` enforce consistent JSON envelopes:
- `successResponse(data, status = 200)`: `{ success: true, data: ... }`
- `errorResponse(message, status = 400, code = "BAD_REQUEST", details = null)`: `{ success: false, error: { code, message, details } }`
