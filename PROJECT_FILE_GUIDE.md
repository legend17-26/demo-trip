# TripPlanner 2.0 – Complete Project & File Navigation Guide

> **Master Developer Instruction Manual**  
> This document is the definitive technical guide for navigating, developing, and maintaining the TripPlanner 2.0 platform in VS Code.

---

## 1. Project Overview & Technology Stack

TripPlanner 2.0 is an AI-powered global travel intelligence and itinerary planning platform. It allows travelers to discover worldwide destinations across 250 countries, explore local attractions via live geographic APIs (Geoapify Places API with OpenTravel fallback), view authentic verified photographs (Wikimedia Commons, Wikipedia, Openverse, Pexels), build detailed multi-day itineraries with scheduled activities, manage travel budgets and categorized expenses, and interact with an AI travel assistant.

### Technology Stack
- **Web Framework**: Next.js 15 (App Router with TypeScript).
- **Backend Runtime**: Node.js 22 LTS with Web Standard APIs (`Request`, `Response`, `NextRequest`, `NextResponse`).
- **Database & ORM**: PostgreSQL 17.11 (hosted on Supabase) accessed via Prisma ORM 5.22.0 with Supavisor transaction connection pooling.
- **Authentication**: Stateful sessions using 32-byte opaque tokens hashed with HMAC-SHA256, Argon2id memory-hard password hashing, and HttpOnly `tp_session` cookies.
- **Frontend Layer**: Zero-dependency vanilla JavaScript ES2022, responsive HTML5 views, and CSS with design tokens.
- **Geographic Services**: Geoapify Places API v2, OpenTravel directory, and `country-state-city` ISO 3166 datasets.
- **Image Pipeline**: Wikimedia Commons API, Wikipedia PageImages API, Openverse API, and Pexels API.
- **Validation**: Zod schema validation across all API endpoints.

---

## 2. Main Folder Explanation

| Directory | Classification | What It Contains | Why It Exists | Developer Tasks Performed Here |
|---|---|---|---|---|
| `frontend/` | Frontend (Canonical Source & Specs) | Canonical source HTML pages (`pages/`), CSS stylesheet (`css/`), JavaScript controllers (`js/`), media assets (`assets/`), and UI documentation. | Serves as the single source of truth for all frontend development. Changes here are automatically synced to `public/` via `npm run frontend:sync` (and during `build`/`dev`). | Edit HTML page views, update CSS styling, write client-side JavaScript controllers, and add frontend assets. |
| `backend/` | Backend (Docs & Hub) | Master API endpoint catalogs, business service specifications, auth documentation, validation rules, and integration guides. | Groups all backend system architecture and documentation into an easily discoverable area in VS Code. | Look up API contracts, verify service responsibilities, and review third-party integration parameters. |
| `database/` | Database (Docs & Hub) | Master 11-table ERD documentation, connection pooler guides, and migration safety guidelines. | Details the relational PostgreSQL schema and Supabase pooler configurations. | Review data relationships, indexing strategies, and safe migration practices. |
| `shared/` | Shared Code | Shared type documentation, API response contracts, and global constants (`SESSION_COOKIE_NAME`). | Isolates cross-cutting contracts and constants to prevent code duplication. | Review API contracts and global application constants. |
| `public/` | Frontend (Runtime Static) | Next.js 15 runtime static assets synced from `frontend/` (9 HTML views, `css/style.css`, 10 JS controllers, and hero photography). | Next.js 15 App Router serves static files directly from this directory to browsers at `/index.html`, `/css/style.css`, `/js/app.js`, etc. | Managed automatically by `scripts/sync-frontend.js`. Avoid editing manually; edit in `frontend/` instead. |
| `src/app/api/` | Backend (Runtime) | 24 Next.js 15 App Router HTTP route handlers (`route.ts`). | The live server-side API entry points for authentication, trips, days, activities, budget, geo discovery, and saved places. | Add new HTTP endpoints, adjust request parsing, and connect route handlers to business services. |
| `src/services/` | Backend (Runtime) | 10 decoupled business service modules (`tripService.ts`, `dayService.ts`, etc.). | Encapsulates all database queries and business logic away from HTTP controllers. | Write database queries, business calculations, and multi-step Prisma transactions. |
| `src/lib/` | Backend / Shared Engine | Prisma client singleton, Argon2id auth helpers, Zod validation schemas, geo providers, and image engines. | Provides shared runtime utilities, cryptographic functions, and external API connectors. | Configure database connection pooler, modify validation schemas, or update external API clients. |
| `src/types/` | Shared / Server Types | TypeScript interfaces for API responses, geographic places, and destination image metadata. | Enforces strict type-safety across server engines and API contracts. | Define new data transfer objects (DTOs) and API payload types. |
| `prisma/` | Database (Runtime) | Canonical `schema.prisma` file and versioned SQL migrations in `prisma/migrations/`. | Prisma ORM requires this specific directory to generate TypeScript clients and apply schema migrations. | Define new Prisma models, configure relations, and generate SQL migrations. |
| `scripts/` | Testing & Automation | Automated test suites (`test-auth.js`, `test-geo.js`, `test-frontend.js`, `verify-supabase-db.js`, `sync-frontend.js`). | Automated validation harnesses ensuring parity, security, database integrity, static asset synchronization, and API correctness. | Run regression tests, check static asset parity, sync frontend source to public runtime, and verify Supabase database health. |
| `docs/` | Documentation | High-level system architecture, API documentation, and historical cleanup reports. | Stores system documentation and architectural audit trails. | Read system architecture overviews and reference previous audit logs. |

---

## 3. Frontend File Explanation

> **Note on Frontend Organization**:  
> All frontend source files are authored in `frontend/` (`pages/`, `css/`, `js/`, `assets/`). The redundant root copies (`*.html`, `css/`, `js/`, `images/`) have been removed from the repository root. `public/` serves as the compiled/synced runtime target for Next.js 15 static serving. Synchronization is managed by `scripts/sync-frontend.js` (`npm run frontend:sync`).

### A. Static HTML Pages (9 Views)

| Source File (`frontend/pages/`) | Runtime Target (`public/`) | Purpose | What It Does |
|---|---|---|---|
| `frontend/pages/index.html` | `public/index.html` | Website Homepage | Serves the main landing page, hero carousel with destination search input, featured destination highlights, and navigation bar. |
| `frontend/pages/login.html` | `public/login.html` | User Authentication Portal | Displays tabbed Login and Registration forms, password strength indicators, error banners, and handles redirect query parameters. |
| `frontend/pages/search.html` | `public/search.html` | Worldwide Destinations Explorer | Provides cascading Country -> Region -> City selectors, Geoapify places discovery, category filter chips, radius slider (5-50km), and attraction cards. |
| `frontend/pages/planner.html` | `public/planner.html` | Interactive Itinerary Planner | Displays trip days in chronological order, supports day reordering, allows activity scheduling with time/cost slots, and shows budget overview. |
| `frontend/pages/budget.html` | `public/budget.html` | Travel Budget Dashboard | Displays overall budget limit vs. spent amount progress bar, categorized expense logging form, expense list, and currency converter. |
| `frontend/pages/profile.html` | `public/profile.html` | User Profile & Preferences | Allows users to view and update display name, biography, avatar, travel preferences (pace, travel style), change password, and view saved places. |
| `frontend/pages/map.html` | `public/map.html` | Geographic Map Explorer | Full-screen interactive Leaflet map rendering clustered destination pins, coordinates, and attraction popup cards. |
| `frontend/pages/chatbot.html` | `public/chatbot.html` | AI Travel Assistant Chat | Real-time conversational interface with prompt suggestions, chat history display, and itinerary recommendation triggers. |
| `frontend/pages/recommendations.html` | `public/recommendations.html` | Curated Travel Suggestions | Displays destination cards recommended based on traveler interests, seasons, and budget preferences with direct itinerary import. |

### B. Frontend JavaScript Controllers (10 Modules)

| Source File (`frontend/js/`) | Runtime Target (`public/js/`) | Purpose | What It Does |
|---|---|---|---|
| `frontend/js/app.js` | `public/js/app.js` | Global App Coordinator | Checks user session via `GET /api/auth/me`, dynamically toggles Login vs. Profile in the navigation bar, and controls the homepage hero slideshow. |
| `frontend/js/auth.js` | `public/js/auth.js` | Client Authentication Controller | Handles login and registration form submissions, client-side input validation, sets session cookies, and executes user logout. |
| `frontend/js/destinations.js` | `public/js/destinations.js` | Destination Discovery Controller | Populates country/region/city dropdowns, calls `GET /api/geo/discover`, renders verified image cards, handles radius filtering, and saves bookmarks. |
| `frontend/js/planner.js` | `public/js/planner.js` | Trip Planner Controller | Fetches trip itineraries (`GET /api/trips/{id}`), handles day addition, triggers drag-and-drop or button-based day reordering, and manages activity CRUD. |
| `frontend/js/budget.js` | `public/js/budget.js` | Budget & Expense Controller | Calls budget and expense APIs, computes total expenses, renders category breakdowns (Food, Lodging, Transport, etc.), and updates progress bars. |
| `frontend/js/profile.js` | `public/js/profile.js` | User Profile Controller | Loads user profile data, handles preference updates, manages password changes, and renders the user's bookmarked destinations. |
| `frontend/js/chatbot.js` | `public/js/chatbot.js` | AI Chat Controller | Dispatches chat prompts, renders conversation bubbles, shows typing animations, and parses travel advice into actionable itinerary items. |
| `frontend/js/recommendations.js` | `public/js/recommendations.js` | Recommendations Controller | Queries recommendation endpoints based on selected vibe chips and renders destination suggestion cards. |
| `frontend/js/map.js` | `public/js/map.js` | Leaflet Map Controller | Initializes Leaflet map instance, fetches destination coordinates, places markers with custom category icons, and binds popup info windows. |
| `frontend/js/ui-utils.js` | `public/js/ui-utils.js` | Shared UI Utility Library | Provides DOM query shortcuts (`qs`, `qsa`), toast notification system (`showToast`), debounce wrappers, and date/currency formatters. |

### C. Stylesheet & Media Assets

| Source Path (`frontend/`) | Runtime Target (`public/`) | Purpose | What It Does |
|---|---|---|---|
| `frontend/css/style.css` | `public/css/style.css` | Master Application Stylesheet | Contains all CSS custom properties (`:root`), typography, responsive layout grids, navbar, form controls, cards, modals, and media queries. |
| `frontend/assets/images/hero-slides/` | `public/images/hero-slides/` | Hero Carousel Slides | High-resolution photographs for mountain, coastal, cultural, and urban travel categories. |

---

## 4. Backend File Explanation

### A. Business Services (`src/services/`)

1. **`tripService.ts`**:
   - *What it does*: Manages `Trips` database records. Handles creating trips, listing user trips, retrieving trips with nested `days` and `activities`, updating trip metadata, and cascade deletion.
   - *Dependencies*: Relies on `src/lib/prisma.ts`.
   - *Communications*: Called by `src/app/api/trips/**/route.ts`.
   - *When to modify*: Modify when adding new trip fields (e.g. travel tags, companion invites) or changing trip status lifecycle rules.

2. **`dayService.ts`**:
   - *What it does*: Manages `TripDays` records. Handles day creation, sequential numbering, notes updates, and atomic batch reordering transactions.
   - *Dependencies*: Relies on `src/lib/prisma.ts`.
   - *Communications*: Called by `src/app/api/trips/[tripId]/days/**/route.ts` and `src/app/api/days/[dayId]/route.ts`.
   - *When to modify*: Modify when altering day scheduling constraints or changing day reordering logic.

3. **`activityService.ts`**:
   - *What it does*: Manages `Activities` records. Schedules activities, updates time slots, costs, locations, and coordinates; verifies user ownership through parent day and trip.
   - *Dependencies*: Relies on `src/lib/prisma.ts`.
   - *Communications*: Called by `src/app/api/days/[dayId]/activities/route.ts` and `src/app/api/activities/[activityId]/route.ts`.
   - *When to modify*: Modify when adding activity properties (e.g. booking confirmation codes, attachments) or custom validation rules.

4. **`budgetService.ts`**:
   - *What it does*: Manages `Budgets` records. Sets budget caps, computes total expenses, calculates remaining amounts, and checks budget overruns.
   - *Dependencies*: Relies on `src/lib/prisma.ts` and `src/lib/money.ts`.
   - *Communications*: Called by `src/app/api/trips/[tripId]/budget/route.ts`.
   - *When to modify*: Modify when changing currency conversion rules or introducing multi-currency budget tracking.

5. **`expenseService.ts`**:
   - *What it does*: Manages `Expenses` records. Logs categorized expenses, lists trip expenses, updates expense records, and recalculates budget sums.
   - *Dependencies*: Relies on `src/lib/prisma.ts`.
   - *Communications*: Called by `src/app/api/trips/[tripId]/expenses/route.ts` and `src/app/api/expenses/[expenseId]/route.ts`.
   - *When to modify*: Modify when adding new expense categories, receipt upload URLs, or split-cost features.

6. **`profileService.ts`**:
   - *What it does*: Manages `UserProfile` records. Fetches user profiles and updates biographies, avatars, preferred currencies, and travel style tags.
   - *Dependencies*: Relies on `src/lib/prisma.ts`.
   - *Communications*: Called by `src/app/api/profile/route.ts`.
   - *When to modify*: Modify when expanding user preference settings.

7. **`savedPlaceService.ts`**:
   - *What it does*: Manages `SavedPlaces` records. Saves destination bookmarks with coordinates, checks bookmark state, and deletes bookmarks with strict user isolation.
   - *Dependencies*: Relies on `src/lib/prisma.ts`.
   - *Communications*: Called by `src/app/api/saved-places/**/route.ts`.
   - *When to modify*: Modify when adding saved place collections, custom notes, or trip import shortcuts.

8. **`sessionService.ts`**:
   - *What it does*: Manages `Sessions` records. Persists HMAC-hashed session tokens, validates session expiration, and deletes sessions upon logout.
   - *Dependencies*: Relies on `src/lib/prisma.ts` and `src/lib/auth.ts`.
   - *Communications*: Called by `src/lib/authGuard.ts`, `src/app/api/auth/login/route.ts`, and `logout/route.ts`.
   - *When to modify*: Modify when changing session lifetime or adding concurrent session limits.

9. **`userService.ts`**:
   - *What it does*: Manages `Users` records. Creates user accounts with Argon2id password hashes, looks up users by email/username, and verifies credentials.
   - *Dependencies*: Relies on `src/lib/prisma.ts` and `src/lib/auth.ts`.
   - *Communications*: Called by `src/app/api/auth/register/route.ts` and `src/app/api/auth/login/route.ts`.
   - *When to modify*: Modify when changing user credential rules, email verification, or account lockout policies.

10. **`index.ts`**:
    - *What it does*: Re-exports all service modules from a single unified import location.

### B. Server Engines & Utilities (`src/lib/`)

1. **`src/lib/prisma.ts`**: PrismaClient singleton configured for Next.js hot-reloading and Supabase connection pooling. Modify when tuning connection limits or query logging.
2. **`src/lib/auth.ts`**: Cryptographic module for Argon2id hashing, HMAC-SHA256 session hashing, and secure cookie creation. Modify when adjusting security parameters.
3. **`src/lib/authGuard.ts`**: Route guard extracting `tp_session` cookie, looking up the active session, and enforcing authentication. Modify when changing auth error responses.
4. **`src/lib/apiResponse.ts`**: Consistent JSON response wrappers (`successResponse`, `errorResponse`). Modify when changing global API response structures.
5. **`src/lib/money.ts`**: Floating-point precision handling and currency formatting.
6. **`src/lib/constants.ts`**: Global constants (`SESSION_COOKIE_NAME`, `SESSION_MAX_AGE_DAYS`).
7. **`src/lib/geo/index.ts`**: Global geographic discovery and autocomplete engine. Selects active provider (`GeoapifyGeoProvider`, `GooglePlacesGeoProvider`, or `OpenTravelGeoProvider`), ranks results, and caches responses.
8. **`src/lib/images/index.ts`**: Destination photography discovery engine. Orchestrates Wikimedia Commons, Wikipedia, Openverse, and Pexels providers with relevance scoring and aspect ratio checks.
9. **`src/lib/validation/*.ts`**: Zod validation schemas for all incoming HTTP payloads. Modify when adding or tightening API input constraints.
10. **`src/middleware.ts`**: Next.js Edge routing guard that redirects unauthenticated visits to `/profile.html` and injects security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`).

---

## 5. API Endpoint Guide (24 Route Files, 36 HTTP Methods)

| API Endpoint | HTTP Method | Purpose | Handler File |
|---|---|---|---|
| `/api/health` | GET | System health check and database connectivity diagnostic. | `src/app/api/health/route.ts` |
| `/api/auth/register` | POST | Registers a new user account with Argon2id password hash. | `src/app/api/auth/register/route.ts` |
| `/api/auth/login` | POST | Verifies credentials, generates session, and sets `tp_session` cookie. | `src/app/api/auth/login/route.ts` |
| `/api/auth/me` | GET | Returns the authenticated user's session profile (requires auth). | `src/app/api/auth/me/route.ts` |
| `/api/auth/logout` | POST | Revokes the active session token and clears auth cookie. | `src/app/api/auth/logout/route.ts` |
| `/api/profile` | GET | Retrieves user profile, bio, preferences, and avatar (requires auth). | `src/app/api/profile/route.ts` |
| `/api/profile` | PATCH | Updates user display name, bio, avatar, and travel style (requires auth). | `src/app/api/profile/route.ts` |
| `/api/trips` | GET | Lists all trips belonging to the authenticated user. | `src/app/api/trips/route.ts` |
| `/api/trips` | POST | Creates a new trip with title, destination, and dates. | `src/app/api/trips/route.ts` |
| `/api/trips/[tripId]` | GET | Retrieves full trip details including days, activities, and budget. | `src/app/api/trips/[tripId]/route.ts` |
| `/api/trips/[tripId]` | PATCH | Updates trip title, destination, dates, or cover photo. | `src/app/api/trips/[tripId]/route.ts` |
| `/api/trips/[tripId]` | DELETE | Soft or hard deletes a trip and all cascading entities. | `src/app/api/trips/[tripId]/route.ts` |
| `/api/trips/[tripId]/days` | GET | Lists all days for a trip in chronological order. | `src/app/api/trips/[tripId]/days/route.ts` |
| `/api/trips/[tripId]/days` | POST | Adds a new day to the trip itinerary. | `src/app/api/trips/[tripId]/days/route.ts` |
| `/api/trips/[tripId]/days/reorder` | PUT | Atomically updates the ordering sequence of trip days. | `src/app/api/trips/[tripId]/days/reorder/route.ts` |
| `/api/days/[dayId]` | PATCH | Updates specific day date or notes. | `src/app/api/days/[dayId]/route.ts` |
| `/api/days/[dayId]` | DELETE | Deletes an itinerary day and reindexes remaining days. | `src/app/api/days/[dayId]/route.ts` |
| `/api/days/[dayId]/activities` | GET | Retrieves all scheduled activities for a day. | `src/app/api/days/[dayId]/activities/route.ts` |
| `/api/days/[dayId]/activities` | POST | Adds a scheduled activity with time, cost, and location. | `src/app/api/days/[dayId]/activities/route.ts` |
| `/api/activities/[activityId]` | PATCH | Updates activity title, time, cost, notes, or coordinates. | `src/app/api/activities/[activityId]/route.ts` |
| `/api/activities/[activityId]` | DELETE | Removes an activity from a day itinerary. | `src/app/api/activities/[activityId]/route.ts` |
| `/api/trips/[tripId]/budget` | GET | Retrieves the overall budget, spent amount, and breakdown. | `src/app/api/trips/[tripId]/budget/route.ts` |
| `/api/trips/[tripId]/budget` | PUT | Sets or updates the total budget target for a trip. | `src/app/api/trips/[tripId]/budget/route.ts` |
| `/api/trips/[tripId]/expenses` | GET | Lists all logged expenses for a trip. | `src/app/api/trips/[tripId]/expenses/route.ts` |
| `/api/trips/[tripId]/expenses` | POST | Logs a new expense item against the trip budget. | `src/app/api/trips/[tripId]/expenses/route.ts` |
| `/api/expenses/[expenseId]` | PATCH | Updates an expense item amount, category, or note. | `src/app/api/expenses/[expenseId]/route.ts` |
| `/api/expenses/[expenseId]` | DELETE | Deletes an expense item and recalculates trip spent totals. | `src/app/api/expenses/[expenseId]/route.ts` |
| `/api/saved-places` | GET | Lists all bookmarked destinations for the user. | `src/app/api/saved-places/route.ts` |
| `/api/saved-places` | POST | Bookmarks a destination place with coordinates. | `src/app/api/saved-places/route.ts` |
| `/api/saved-places/[placeId]` | DELETE | Removes a saved place bookmark (ownership verified). | `src/app/api/saved-places/[placeId]/route.ts` |
| `/api/geo/countries` | GET | Returns full ISO 3166 dataset with country names & flags. | `src/app/api/geo/countries/route.ts` |
| `/api/geo/countries/[countryCode]/regions` | GET | Returns administrative regions/states for a given country. | `src/app/api/geo/countries/[countryCode]/regions/route.ts` |
| `/api/geo/cities` | GET | Returns cities within a country and optional region filter. | `src/app/api/geo/cities/route.ts` |
| `/api/geo/search` | GET | Fast destination autocomplete search with ranking. | `src/app/api/geo/search/route.ts` |
| `/api/geo/discover` | GET | Live attraction discovery with Geoapify / OpenTravel. | `src/app/api/geo/discover/route.ts` |
| `/api/geo/images` | GET | Verified destination image discovery & attribution. | `src/app/api/geo/images/route.ts` |

---

## 6. Database Guide (11 Tables & Relationships)

The database schema is defined in `prisma/schema.prisma` and hosted on Supabase PostgreSQL 17:

1. **`Users`**: Primary user table storing unique email, username, Argon2id `passwordHash`, role, and account status.
2. **`UserProfile`**: 1:1 relation with `Users` (`userId` unique). Stores `bio`, `avatarUrl`, `preferredCurrency`, `travelStyles`, and dietary tags.
3. **`Sessions`**: 1:N relation with `Users`. Stores HMAC-SHA256 `tokenHash`, `expiresAt` (7 days), and handles session revocation.
4. **`Trips`**: 1:N relation with `Users`. Core travel itinerary container storing `title`, `destination`, `startDate`, `endDate`, and `status`.
5. **`TripDays`**: 1:N relation with `Trips` (`tripId`). Sequential days within a trip with unique constraint `[tripId, dayNumber]`.
6. **`Activities`**: 1:N relation with `TripDays` (`dayId`). Scheduled attractions, dining, or transport with `timeSlot`, `cost`, `location`, and coordinates.
7. **`Budgets`**: 1:1 relation with `Trips` (`tripId` unique). Stores `totalBudget` cap, `currency`, and notes.
8. **`Expenses`**: 1:N relation with `Trips` (`tripId`). Logged expenses with `amount`, `currency`, `category`, and `date`.
9. **`SavedPlaces`**: 1:N relation with `Users` (`userId`). User bookmarks with `placeName`, `latitude`, `longitude`, `category`, and `imageUrl`.
10. **`ChatConversations`**: 1:N relation with `Users` (`userId`). Chat thread metadata for the AI assistant.
11. **`ChatMessages`**: 1:N relation with `ChatConversations` (`conversationId`). Individual message content and sender role (`user`, `assistant`, `system`).

---

## 7. Authentication Flow Walkthrough

```
[Browser /login.html]
       │
       ▼  (POST /api/auth/login with email & password)
[src/app/api/auth/login/route.ts]
       │
       ▼  (Validate body via authSchemas.ts)
[src/services/userService.ts] ──> (Verify Argon2id hash via src/lib/auth.ts)
       │
       ▼  (Generate 32-byte opaque token)
[src/services/sessionService.ts] ──> (Store HMAC-SHA256(token) in Sessions table)
       │
       ▼  (Set-Cookie: tp_session=<token>; HttpOnly; SameSite=Lax; Max-Age=604800)
[Browser Cookie Store]
       │
       ▼  (Subsequent request to protected page or API, e.g. /profile.html)
[src/middleware.ts] ──> (Check cookie exists; if missing, redirect to /login.html?redirect=...)
       │
       ▼  (Incoming API request: GET /api/trips)
[src/lib/authGuard.ts] ──> (Extract cookie, hash token, query Sessions + Users in PostgreSQL)
       │
       ▼  (Return authenticated user context to route handler)
[src/app/api/trips/route.ts]
```

---

## 8. External API Integration Guide

### A. Geoapify Places API v2
- **Integration File**: `src/lib/geo/providers/geoapifyProvider.ts`
- **Configuration**: Uses `GEOAPIFY_API_KEY` in `.env`.
- **Purpose**: Powers live worldwide attraction discovery and point-of-interest searching across categories (`tourism.attraction`, `entertainment`, `catering.restaurant`, etc.).
- **Fallback**: Automatically falls back to `OpenTravelGeoProvider` if the key is missing or quota is exhausted.

### B. Destination Image Discovery Engine
- **Integration Files**: `src/lib/images/providers/*.ts`
- **Providers**:
  - `wikimediaCommonsProvider.ts`: Searches Wikimedia Commons for CC-licensed photographs with attribution.
  - `wikipediaImageProvider.ts`: Fetches verified Wikipedia PageImages.
  - `openverseProvider.ts`: Searches Openverse open-license repository.
  - `pexelsProvider.ts`: Optional high-res stock photography (`PEXELS_API_KEY`).
- **Where to Update**: Add new image providers in `src/lib/images/providers/` and register them in `createProviders()` in `src/lib/images/index.ts`.

---

## 9. Common Development Tasks

### How to Change Homepage Content
1. Open `public/index.html` and modify the relevant section (hero title, search placeholders, or featured cards).
2. Ensure you mirror changes to root `index.html` (or run parity check) to keep test assertions synchronized.

### How to Change CSS
1. Open `public/css/style.css` (and mirrored root `css/style.css`).
2. To alter colors, update CSS custom properties in `:root` (e.g. `--primary-color`).
3. Save and refresh browser; changes take effect immediately without recompilation.

### How to Modify a Frontend Button
1. Locate the button's DOM ID in the corresponding HTML file (e.g. `#add-day-btn` in `public/planner.html`).
2. Open the matching controller in `public/js/` (e.g. `public/js/planner.js`).
3. Locate the event listener (`qs('#add-day-btn').addEventListener('click', ...)`) and modify the action logic.

### How to Add a New HTML Page
1. Create `public/your-page.html` (and copy to root `your-page.html` if parity test is updated).
2. Link `css/style.css` and `js/ui-utils.js` in the `<head>`.
3. Create a matching controller `public/js/your-page.js` if dynamic behavior is needed.
4. If authentication is required, add your page path to `PROTECTED_PAGES` in `src/middleware.ts`.

### How to Add a New API Endpoint
1. Create a new directory under `src/app/api/` matching your endpoint path (e.g. `src/app/api/trips/[tripId]/share/route.ts`).
2. Export async HTTP handler functions (`GET`, `POST`, etc.):
   ```typescript
   import { NextRequest } from "next/server";
   import { requireAuth } from "@/lib/authGuard";
   import { successResponse, errorResponse } from "@/lib/apiResponse";

   export async function POST(req: NextRequest, { params }: { params: { tripId: string } }) {
     const auth = await requireAuth(req);
     if (!auth.authenticated) return errorResponse("Unauthorized", 401);
     // ... logic
     return successResponse({ shared: true });
   }
   ```

### How to Modify Trip Functionality
1. Open `src/services/tripService.ts`.
2. Add or update the service method interacting with `prisma.trips`.
3. Call the updated service method from `src/app/api/trips/**/route.ts`.
4. Update frontend controller in `public/js/planner.js` to handle the new payload.

### How to Modify Database Access Safely
1. NEVER run `prisma db push` on Supabase.
2. Edit `prisma/schema.prisma` with your model or field changes.
3. In development, generate a migration: `npx prisma migrate dev --name your_migration_name`.
4. Run `npm run prisma:generate` to regenerate TypeScript types.
5. In production/CI, apply migrations safely with `npm run prisma:deploy`.
6. Run `npm run verify:db` to verify database health.

### How to Change Authentication Behavior
1. Password hashing or cookie options: Edit `src/lib/auth.ts`.
2. Route protection: Edit `src/middleware.ts` or `src/lib/authGuard.ts`.
3. User registration/login business logic: Edit `src/services/userService.ts`.

### How to Add a New External API
1. Create a client wrapper in `src/lib/` (e.g. `src/lib/integrations/weatherProvider.ts`).
2. Read API keys from `process.env` (never hardcode secrets).
3. Add placeholder variable to `.env.example`.
4. Expose data to the frontend via an internal API route under `src/app/api/`.

---

## 10. Important Architectural Rules

1. **Static Files Location**: Next.js serves static assets exclusively from `public/`. Never delete or alter `public/` structure without verifying static file serving.
2. **Root & Public Parity**: `scripts/test-frontend.js` verifies that root and `public/` static files (`.html`, `.css`, `.js`) match byte-for-byte. Always keep both synchronized.
3. **App Router Routing**: All API routes must remain in `src/app/api/**/route.ts`. Next.js does not recognize route handlers moved outside `src/app/api/`.
4. **Prisma Requirements**: Prisma CLI strictly requires `prisma/schema.prisma` and `prisma/migrations/`. Do not move the `prisma/` folder.
5. **No Database Destruction**: Never drop tables, reset the database, or execute destructive DDL commands against Supabase.
6. **No Exposed Secrets**: Keep all API keys (`GEOAPIFY_API_KEY`, `SESSION_SECRET`, `DATABASE_URL`) server-side. Never expose them to browser JavaScript or client-side assets.

---

## 11. Development & Verification Commands

All available scripts from `package.json`:

| Command | Execution | Purpose |
|---|---|---|
| `npm run dev` | `next dev` | Starts Next.js development server on `http://localhost:3000`. |
| `npm run build` | `prisma generate && next build` | Compiles Prisma client and generates optimized Next.js production build. |
| `npm run start` | `next start` | Runs the compiled Next.js production server. |
| `npm run lint` | `next lint` | Runs Next.js ESLint static code analysis. |
| `npm run prisma:generate` | `prisma generate` | Generates TypeScript client types from `prisma/schema.prisma`. |
| `npm run prisma:migrate` | `prisma migrate dev` | Creates and applies a new database migration in development. |
| `npm run prisma:deploy` | `prisma migrate deploy` | Applies pending migrations in production without prompts. |
| `npm run prisma:push` | `prisma db push` | Pushes schema state directly (use only in local testing, never in prod). |
| `npm run prisma:seed` | `node scripts/seed.js` | Seeds initial sample destination and category data. |
| `npm run test:auth` | `node scripts/test-auth.js` | Runs Phase 2 Authentication & Security test suite (15 scenarios). |
| `npm run test:trips` | `node scripts/test-trips.js` | Runs Trip CRUD API test suite. |
| `npm run test:days` | `node scripts/test-days.js` | Runs Trip Days & Reordering test suite. |
| `npm run test:activities` | `node scripts/test-activities.js` | Runs Activity scheduling and ownership test suite. |
| `npm run test:budget` | `node scripts/test-budget.js` | Runs Budget limits & calculation test suite. |
| `npm run test:expenses` | `node scripts/test-expenses.js` | Runs Categorized expense tracking test suite. |
| `npm run test:geo` | `node scripts/test-geo.js` | Runs Worldwide Geographic & Image enrichment test suite (20 scenarios). |
| `npm run test:frontend` | `node scripts/test-frontend.js` | Runs Phase 3.6 Frontend static parity & E2E integration suite (11 scenarios). |
| `npm run verify:db` | `node scripts/verify-supabase-db.js` | Verifies live Supabase PostgreSQL connection and all 11 required tables. |
| `npx tsc --noEmit` | `tsc --noEmit` | Validates TypeScript compilation across the entire project with zero code emission. |
