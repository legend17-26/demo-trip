# TRIPPLANNER 2.0 – PHASE 3.1: CORE TRIP MANAGEMENT AUDIT & IMPLEMENTATION PLAN

**Document ID:** TP2-PHASE-3.1-PLAN  
**Date:** November 11, 2026  
**Status:** Audit & Planning Complete (Awaiting Approval for Phase 3.2)  
**Target Repository:** `c:\Users\ADMIN\Downloads\Hustle\trip planner`  

---

## 1. EXISTING ARCHITECTURE ANALYSIS

### 1.1 Runtime, Framework & Dependency Baseline
Inspection of `package.json`, `next.config.ts`, `tsconfig.json`, and `prisma/schema.prisma` confirms the following active production stack:
- **Framework:** Next.js `^15.1.0` (App Router; resolved build version `15.5.29`) with React `19.0.0` and TypeScript `5.7.2`.
- **Database & ORM:** Supabase-hosted PostgreSQL with Prisma ORM `5.22.0` (`@prisma/client` + `prisma`), configured with dual connection strings (`url = env("DATABASE_URL")` for runtime PgBouncer transaction pooling and `directUrl = env("DIRECT_URL")` for migrations).
- **Validation & Cryptography:** Zod `3.24.1` for schema validation; `@node-rs/argon2` `2.0.2` for password hashing; Node.js `crypto` HMAC-SHA256 for opaque session token hashing.
- **No Unnecessary Dependencies:** No Docker, Neon, or Express dependencies are used in the active Next.js root application. (Note: A legacy `backend/` directory from Phase 1 containing `server.js` and Express 5.2.1 still exists in the workspace, unused by Next.js.)

### 1.2 Directory & Asset Serving Topology
- **Backend & App Router (`src/`):**
  - `src/app/page.tsx` redirects `/` to `/index.html`.
  - `src/app/api/*` hosts Next.js Route Handlers returning standardized envelopes via `src/lib/apiResponse.ts` (`jsonSuccess`, `jsonError`, `handleApiError`).
  - `src/lib/prisma.ts` exports the singleton `prisma` instance and `checkDatabaseConnection()`.
  - `src/middleware.ts` executes in Edge runtime, injects security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection: 1; mode=block`), and redirects requests to `/profile` or `/profile.html` to `/login.html?redirect=...` when the `tp_session` cookie is absent.
- **Frontend Assets (Root vs. `public/` Mirroring):**
  - All 9 HTML views (`index.html`, `search.html`, `planner.html`, `budget.html`, `recommendations.html`, `map.html`, `chatbot.html`, `profile.html`, `login.html`), `css/style.css`, and `js/*.js` exist in **both** the repository root and mirrored inside `public/`.
  - Next.js serves static files from `public/` (`public/planner.html` -> `/planner.html`, `public/js/planner.js` -> `/js/planner.js`). Keeping `public/` and root copies synchronized—or treating `public/` as the canonical Next.js static root and updating both consistently—is critical during Phase 3.2 frontend integration.

### 1.3 Authenticated Session Flow
1. Login (`POST /api/auth/login`) and Registration (`POST /api/auth/register`) call `createSession()` in `src/lib/services/sessionService.ts`, generating a 32-byte random hex token, storing its HMAC-SHA256 digest (`sessionTokenHash`) in the `Sessions` table, and issuing an `HttpOnly`, `SameSite=Lax`, `Path=/` (`Secure` in production) cookie named `tp_session`.
2. Protected Route Handlers (`src/app/api/profile/route.ts`, `src/app/api/auth/me/route.ts`) extract the token via `extractSessionToken(req.headers.get("cookie"))` from `src/lib/auth.ts` and call `validateSession(token)`.
3. `validateSession()` looks up the hash in `Sessions` (including `user` and `user.profile`), rejects and asynchronously purges expired records (`expiresAt < new Date()`), updates `lastActiveAt` if older than 10 minutes, and returns `SessionValidationResult | null`.
4. **Architectural Gap Identified:** Cookie extraction and `validateSession()` boilerplate is currently duplicated across `src/app/api/profile/route.ts` (`GET` and `PUT`) and `src/app/api/auth/me/route.ts`. Introducing a shared `requireAuth(req)` guard utility will standardize authentication checks across all Phase 3 endpoints.

---

## 2. EXISTING FUNCTIONALITY

### 2.1 Implemented Backend & Database Capabilities
- **Authentication Endpoints:**
  - `POST /api/auth/register` — Zod-validated registration (`registerSchema`), email/username uniqueness checks, Argon2id hashing, transactional `Users` + `UserProfile` creation, automatic session issuance.
  - `POST /api/auth/login` — Email or username lookup (`authenticateUser`), Argon2id verification, session issuance.
  - `POST /api/auth/logout` — Revokes `Sessions` record and clears `tp_session` cookie.
  - `GET /api/auth/me` — Returns authenticated user identity and session expiry.
- **Profile & Stats Endpoints:**
  - `GET /api/profile` — Calls `getUserProfileWithStats(userId)` in `src/lib/services/profileService.ts`, which queries `Users`, `UserProfile`, counts `trips`, `expenses`, `savedPlaces`, sums `Trips.estimatedBudget`, and counts distinct `Trips.country` values.
  - `PUT /api/profile` — Updates `Users` (`fullName`, `username`) and upserts `UserProfile` (`profileImage`, `preferredCurrency`, `travelPreference`, `preferredTravelStyle`), enforcing `verifyOwnership(targetUserId, authenticatedUserId)`.
- **Health Check:** `GET /api/health` runs `SELECT 1` via `checkDatabaseConnection()`.
- **Reusable Backend Helpers:**
  - `src/lib/apiResponse.ts`: `jsonSuccess`, `jsonError`, `handleApiError` (automatically converts `ZodError` to HTTP `422 VALIDATION_ERROR` and custom errors with `statusCode`/`code` to matching HTTP status codes).
  - `src/lib/services/profileService.ts`: `AuthorizationError` (`403 FORBIDDEN`) and `verifyOwnership()`.

### 2.2 Existing Frontend Pages & Trip-Related UI
- **`profile.html` & `public/js/profile.js`:**
  - Auth-guarded on load via `GET /api/auth/me` (redirects to `login.html?redirect=profile.html` if unauthenticated).
  - Fetches `GET /api/profile`, populates `#stat-trips`, `#stat-budget`, `#stat-countries`, and manages `#profile-settings-form` via `PUT /api/profile`.
- **`planner.html` & `public/js/planner.js`:**
  - Preserves `#itineraryForm` (`onsubmit="generateItinerary(event)"`), inputs `#dest-input`, `#days-input` (`min=1`, `max=14`, default `3`), `#budget-input` (`budget`, `moderate`, `luxury`), `#type-input` (`Solo`, `Family`, `Couple`, `Friends`), interest chips (`toggleInterest(this)`), and `#output-canvas` (`#canvas-placeholder`).
  - Reads `?dest=` or `?query=` URL parameters into `#dest-input`.
  - CSS styles for `.day-card`, `.day-title`, `.timeline-item`, and `.timeline-time` are already defined in `planner.html`.
- **`budget.html` & `public/js/budget.js`:**
  - Preserves `#input-limit` (default `3000`), `#exp-hotel` (`850`), `#exp-flight` (`620`), `#exp-food` (`400`), `#exp-transport` (`180`), `#exp-shopping` (`350`), `#exp-extra` (`150`).
  - `calculateFinancials()` recalculates `#val-total`, `#val-spent`, `#val-remaining`, updates `#remaining-container` overdraft styling, and renders the dynamic SVG donut chart `#pie-svg` (`viewBox="0 0 42 42"`) and `#chart-legend`.
- **`index.html` & `search.html`:**
  - Trending cards on `index.html` link to `planner.html?dest=Agra|Dubai|Paris`. `search.html` (`public/js/destinations.js`) also routes destination selections to `planner.html?dest=...`.

---

## 3. MISSING FUNCTIONALITY

1. **No Trip, Day, Activity, Budget, or Expense APIs:** Zero routes exist under `src/app/api/trips`, `src/app/api/days`, `src/app/api/activities`, `src/app/api/budgets`, or `src/app/api/expenses`.
2. **No Trip Domain Services or Zod Schemas:** Missing `tripService.ts`, `tripDayService.ts`, `activityService.ts`, `budgetService.ts`, `expenseService.ts`, and `src/lib/validation/tripSchemas.ts`.
3. **No Shared Auth Guard Helper:** No reusable `requireAuth(req)` utility for API routes.
4. **Disconnected Trip Dashboard (`profile.html`):** Does not list the user's saved trips, allow creating/opening/editing/deleting trips, or navigate into a trip's planner/budget view (`planner.html?tripId=...`, `budget.html?tripId=...`).
5. **Disconnected Planner (`planner.html` / `planner.js`):** `generateItinerary(event)` renders a static placeholder message instead of creating/updating a `Trips` record in PostgreSQL, initializing `TripDays` (Day 1..N), or managing daily `Activities`.
6. **Disconnected Budget & Expense Ledger (`budget.html` / `budget.js`):** Operates solely on hardcoded in-memory defaults; cannot load/save `Budgets` for a specific `tripId`, nor record, edit, filter, or delete itemized `Expenses` records in PostgreSQL.

---

## 4. PROPOSED API ENDPOINTS AND HTTP METHODS

All endpoints below require a valid `tp_session` cookie (`401 UNAUTHORIZED` if missing/expired), validate input with Zod (`422 VALIDATION_ERROR`), verify resource ownership (`403 FORBIDDEN` if owned by another user, `404 NOT_FOUND` if missing), and return `jsonSuccess` / `jsonError`.

### 4.1 Trips API (`/api/trips`)
| Method | Endpoint | Purpose | Key Request Fields / Query Params | Success Status |
| :--- | :--- | :--- | :--- | :---: |
| `GET` | `/api/trips` | List all trips owned by authenticated user (with optional filters) | `?status=ACTIVE&search=...` | `200` |
| `POST` | `/api/trips` | Create a new trip, auto-generate `TripDays` (1..`numberOfDays`), and initialize `Budgets` record in a transaction | `tripName`, `destination`, `country`, `startDate?`, `endDate?`, `numberOfDays`, `numberOfTravellers`, `travelType`, `budgetTier`, `estimatedBudget`, `currency`, `status?` | `201` |
| `GET` | `/api/trips/[tripId]` | Fetch full trip details including ordered `tripDays` -> `activities`, `budget`, and `expenses` | Path: `tripId` (UUID) | `200` |
| `PATCH` | `/api/trips/[tripId]` | Update trip metadata, dates, travellers, status, budgetTier, estimatedBudget, currency | Partial update payload (reconciles/adjusts `TripDays` only safely when requested or preserves existing day data) | `200` |
| `DELETE` | `/api/trips/[tripId]` | Permanently delete a trip (cascades to days, activities, budget, expenses) | Path: `tripId` (UUID) | `200` |

### 4.2 Trip Days & Daily Itinerary API (`/api/trips/[tripId]/days` & `/api/days/[dayId]`)
| Method | Endpoint | Purpose | Key Payload | Success Status |
| :--- | :--- | :--- | :--- | :---: |
| `GET` | `/api/trips/[tripId]/days` | List ordered `TripDays` (`dayNumber ASC`) with nested `activities` | Path: `tripId` | `200` |
| `POST` | `/api/trips/[tripId]/days` | Append or insert a new day (auto-computes next `dayNumber` if omitted; updates `Trips.numberOfDays` in transaction) | `dayNumber?`, `date?`, `title`, `description?` | `201` |
| `PATCH` | `/api/days/[dayId]` | Update a day's `title`, `description`, `date`, or `dayNumber` | `title?`, `description?`, `date?`, `dayNumber?` | `200` |
| `DELETE` | `/api/days/[dayId]` | Delete a day (cascades its `Activities`) and re-sequence remaining `dayNumber` values & `Trips.numberOfDays` | Path: `dayId` | `200` |

### 4.3 Activities API (`/api/days/[dayId]/activities` & `/api/activities/[activityId]`)
| Method | Endpoint | Purpose | Key Payload | Success Status |
| :--- | :--- | :--- | :--- | :---: |
| `POST` | `/api/days/[dayId]/activities` | Add an activity to a specific `TripDays` record | `activityName`, `description?`, `location?`, `estimatedCost?`, `currency?`, `startTime?`, `endTime?`, `category?` | `201` |
| `PATCH` | `/api/activities/[activityId]` | Edit an activity (including moving to another `tripDayId` owned by the same trip/user) | Partial fields (`activityName`, `startTime`, `endTime`, `estimatedCost`, `category`, `tripDayId?`, etc.) | `200` |
| `DELETE` | `/api/activities/[activityId]` | Remove an activity from a day | Path: `activityId` | `200` |

### 4.4 Budget API (`/api/trips/[tripId]/budget`)
| Method | Endpoint | Purpose | Key Payload | Success Status |
| :--- | :--- | :--- | :--- | :---: |
| `GET` | `/api/trips/[tripId]/budget` | Retrieve trip `Budgets` breakdown + computed `Expenses` totals by category + activity cost sum | Path: `tripId` | `200` |
| `PUT` | `/api/trips/[tripId]/budget` | Upsert category allocations (`accommodationCost`, `flightCost`, `foodCost`, `transportCost`, `activitiesCost`, `shoppingCost`, `miscellaneousCost`, `currency`) and recompute `totalEstimatedCost` (optionally syncing `Trips.estimatedBudget`) | Category cost numbers (`>= 0`), `currency` | `200` |

### 4.5 Expense Tracking API (`/api/trips/[tripId]/expenses` & `/api/expenses/[expenseId]`)
| Method | Endpoint | Purpose | Key Payload | Success Status |
| :--- | :--- | :--- | :--- | :---: |
| `GET` | `/api/trips/[tripId]/expenses` | List all `Expenses` for a trip (ordered by `expenseDate DESC, createdAt DESC`), plus category summary | `?category=...` | `200` |
| `POST` | `/api/trips/[tripId]/expenses` | Log a new expense tied to `userId` and `tripId` | `category`, `description`, `amount` (`> 0`), `currency?`, `expenseDate?` | `201` |
| `PATCH` | `/api/expenses/[expenseId]` | Edit an existing expense record | Partial fields (`category`, `description`, `amount`, `currency`, `expenseDate`) | `200` |
| `DELETE` | `/api/expenses/[expenseId]` | Delete an expense record | Path: `expenseId` | `200` |

---

## 5. DATABASE RELATIONSHIP ANALYSIS

### 5.1 Schema Coverage Audit (`prisma/schema.prisma`)
All 11 tables already exist in Supabase PostgreSQL (`prisma/migrations/0_init/migration.sql`). **No schema migration or `db push` is required to implement Phase 3.**

| Entity | Primary Key | Foreign Keys & Relationships | Deletion Behavior | Indexes / Unique Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `Users` | `id` (UUID) | Parent of `Trips`, `Expenses`, `Sessions`, `UserProfile` | Root owner | `email` (unique, idx), `username` (unique, idx) |
| `Trips` | `id` (UUID) | `userId` -> `Users.id` | `onDelete: Cascade` | `@@index([userId])`, `@@index([destination])` |
| `TripDays` | `id` (UUID) | `tripId` -> `Trips.id` | `onDelete: Cascade` | `@@unique([tripId, dayNumber])`, `@@index([tripId])` |
| `Activities` | `id` (UUID) | `tripDayId` -> `TripDays.id` | `onDelete: Cascade` | `@@index([tripDayId])` |
| `Budgets` | `id` (UUID) | `tripId` -> `Trips.id` (1:1) | `onDelete: Cascade` | `tripId @unique`, `@@index([tripId])` |
| `Expenses` | `id` (UUID) | `userId` -> `Users.id`, `tripId` -> `Trips.id` | `onDelete: Cascade` on both | `@@index([userId])`, `@@index([tripId])` |

### 5.2 Relationship Integrity & Edge-Case Rules
1. **Unique Constraint on `TripDays (tripId, dayNumber)`:**
   - Deleting Day 2 from a 3-day trip requires re-sequencing Day 3 -> Day 2 inside a `prisma.$transaction`, or updating `dayNumber` carefully to avoid transient unique constraint collisions on `(tripId, dayNumber)`. When re-sequencing, update remaining days in ascending order after deletion (e.g., deleting `dayNumber = 2` means `3 -> 2` does not collide since `2` is already deleted).
2. **Cascading Deletion Implications:**
   - Deleting a `Trips` row automatically deletes all child `TripDays`, `Activities`, `Budgets`, and `Expenses` in PostgreSQL. Frontend UI must show an explicit confirmation modal before issuing `DELETE /api/trips/[tripId]`.
   - For archiving without data loss, `PATCH /api/trips/[tripId]` supports setting `status: "CANCELLED"` or `"COMPLETED"`.
3. **Date Consistency (`startDate`, `endDate`, `numberOfDays`):**
   - Zod refinement should enforce `endDate >= startDate` when both are provided, and derive/validate `numberOfDays` (`1..30`) consistently.
4. **Budget & Expense Totals Consistency:**
   - `Budgets.totalEstimatedCost` should always be server-computed as the sum of the 7 category cost fields (`accommodationCost + flightCost + foodCost + transportCost + activitiesCost + shoppingCost + miscellaneousCost`) to prevent client tampering or arithmetic drift.
   - Because `Activities` has no `createdAt` or `sortOrder` column in the frozen schema, `TripDays.activities` will be ordered deterministically by `startTime` ascending (`nulls: last` or string sort) with `id` as tiebreaker.

---

## 6. FRONTEND INTEGRATION PLAN

All existing HTML layouts, CSS tokens (`css/style.css`), and DOM IDs will be preserved. Both `public/` and root copies of modified HTML/JS files will remain synchronized (or root synced with `public/`).

### 6.1 Profile Trip Dashboard (`profile.html` & `js/profile.js`)
- Preserve existing sidebar profile card, 3-stat summary bar (`#stat-trips`, `#stat-budget`, `#stat-countries`), and `#profile-settings-form`.
- Add a **"My Trips"** dashboard section below Account Preferences displaying:
  - "Create New Trip" quick action / button linking to `planner.html` or inline creation modal.
  - Trip cards showing `tripName`, `destination`, `country`, date range / `numberOfDays`, `numberOfTravellers`, `travelType`, `budgetTier`, `estimatedBudget` (`currency`), and `status` badge (`DRAFT`, `ACTIVE`, `COMPLETED`, `CANCELLED`).
  - Per-trip action buttons: **Open Planner** (`planner.html?tripId=...`), **Manage Budget** (`budget.html?tripId=...`), **Status Toggle**, and **Delete Trip** (with confirmation).
- Refresh `#stat-trips`, `#stat-budget`, and `#stat-countries` automatically after trip creation/deletion via `GET /api/profile`.

### 6.2 AI Planner -> Trip & Itinerary Builder (`planner.html` & `js/planner.js`)
- Preserve `#itineraryForm` (`#dest-input`, `#days-input`, `#budget-input`, `#type-input`, `.interest-chip`, `#output-canvas`).
- Add non-intrusive optional fields inside `#itineraryForm` (Trip Name, Country, Start Date, End Date, Travellers count, Status) and an active trip selector / header banner when editing `?tripId=...`.
- **Authenticated Flow:**
  - If `?tripId=...` is present, load `GET /api/trips/[tripId]` and render the trip's `TripDays` (`.day-card`) and `Activities` (`.timeline-item`) inside `#output-canvas`, with inline controls to edit trip metadata, add/edit/delete days, and add/edit/delete activities.
  - Submitting `#itineraryForm` creates a new `Trips` record (`POST /api/trips` -> creates trip + `TripDays` + default `Budgets`) or updates the active trip (`PATCH /api/trips/[tripId]`), then displays the structured day cards ready for activity CRUD.
- **Unauthenticated Flow:**
  - If `GET /api/auth/me` returns `401`, display a clear prompt to sign in (`login.html?redirect=planner.html`) before saving/persisting trips, preserving public navigation access.

### 6.3 Budget Calculator & Expense Ledger (`budget.html` & `js/budget.js`)
- Preserve `#input-limit`, `#exp-hotel`, `#exp-flight`, `#exp-food`, `#exp-transport`, `#exp-shopping`, `#exp-extra`, `#val-total`, `#val-spent`, `#val-remaining`, `#pie-svg`, and `#chart-legend`.
- Add a **Trip Selector bar** at the top of the workspace (populated from `GET /api/trips`, auto-selecting `?tripId=...` if supplied).
- When a trip is selected:
  - Load `GET /api/trips/[tripId]/budget` and `GET /api/trips/[tripId]/expenses`.
  - Populate category allocations and add a **"Save Budget Plan"** button (`PUT /api/trips/[tripId]/budget`) plus a **"Tracked Expenses Ledger"** panel allowing users to add (`POST /api/trips/[tripId]/expenses`), edit (`PATCH /api/expenses/[expenseId]`), and delete (`DELETE /api/expenses/[expenseId]`) real expenses, comparing Planned vs. Actual Spent.
- Preserve existing instant `oninput="calculateFinancials()"` behavior for live SVG chart feedback (and offline/unauthenticated calculator fallback).

---

## 7. SECURITY CONSIDERATIONS

1. **Mandatory Auth Guard (`requireAuth`):** Every Trip, Day, Activity, Budget, and Expense endpoint must call `requireAuth(req)` (extract `tp_session` cookie -> `validateSession(token)` -> return `401` if invalid/expired). Never trust `userId` from request body or query params.
2. **Transitive Ownership Verification (IDOR Prevention):**
   - **Trips & Trip-scoped endpoints** (`/api/trips/[tripId]`, `/days`, `/budget`, `/expenses`): Query `Trips` by `id`, return `404` if missing, and call `verifyOwnership(trip.userId, authUser.id)` (`403` on mismatch).
   - **Day-scoped endpoints** (`/api/days/[dayId]`, `/api/days/[dayId]/activities`): Join `trip` (`include: { trip: { select: { userId: true } } }`) and enforce `verifyOwnership(day.trip.userId, authUser.id)`.
   - **Activity-scoped endpoints** (`/api/activities/[activityId]`): Join `tripDay -> trip` and verify `activity.tripDay.trip.userId === authUser.id`. When moving an activity via `tripDayId`, also verify the target `tripDayId` belongs to the same authenticated user (and same trip).
   - **Expense-scoped endpoints** (`/api/expenses/[expenseId]`): Verify `verifyOwnership(expense.userId, authUser.id)` (and confirm `expense.trip.userId === authUser.id`).
3. **Input Validation & Sanitization:**
   - Validate UUID format (`z.string().uuid()`) on all route params (`tripId`, `dayId`, `activityId`, `expenseId`) to fail fast with `400`/`422` before hitting Prisma.
   - Enforce numeric bounds (`numberOfDays`: `1..30`, `numberOfTravellers`: `1..50`, costs/amounts: finite non-negative numbers, expense `amount > 0`), enum validation (`travelType`, `budgetTier`, `status`, `category`), and string length limits.
4. **XSS Prevention on Dynamic DOM Rendering:**
   - Existing `js/*.js` scripts frequently interpolate strings into `innerHTML`. In Phase 3.2 frontend code, user-entered fields (`tripName`, `destination`, `activityName`, `description`) must be rendered via `textContent` / DOM node creation or an `escapeHtml()` utility before insertion.
5. **Secrets & Logging Hygiene:**
   - Never log cookies, `DATABASE_URL`, `DIRECT_URL`, or `SESSION_SECRET`. Never expose `passwordHash` or `Sessions` rows in API responses.

---

## 8. TESTING STRATEGY

Tests must verify **real Supabase PostgreSQL persistence** (using clearly identifiable temporary records, cleaned up in `finally` blocks) alongside validation and isolation checks:

1. **Unit & Validation Tests (`scripts/test-trips-validation.js`):**
   - Zod schema validation for valid/invalid trip payloads (`endDate < startDate`, `numberOfDays > 30`, negative costs, invalid status/categories, malformed UUIDs).
   - Server-side `Budgets.totalEstimatedCost` arithmetic aggregation.
2. **Real Database & Service Integration Suite (`scripts/test-trips-db.js`):**
   - Creates two isolated temporary test users (`User A` and `User B`) in Supabase PostgreSQL via `userService`.
   - **Trip CRUD:** Create trip (verifies auto-created `TripDays` and `Budgets`), list trips for User A, update dates/travellers/status, verify persistence.
   - **TripDay & Activity CRUD:** Add day, update day, create/update/delete activities, delete day and verify `dayNumber` re-sequencing and `Trips.numberOfDays` sync.
   - **Budget & Expense Tracking:** Upsert `Budgets`, create/update/delete `Expenses`, verify category sum and total spent calculations.
   - **Cross-User Isolation (IDOR Tests):** Verify User B receives `AuthorizationError (403)` when attempting to read, update, or delete User A's Trip, TripDay, Activity, Budget, or Expense.
   - **Cascading Delete Verification:** Delete User A's trip and confirm `TripDays`, `Activities`, `Budgets`, and `Expenses` rows are removed in PostgreSQL; delete temporary test users in `finally`.
3. **HTTP API & Auth Flow Verification:**
   - Verify unauthenticated requests (`401`), authenticated cookie requests (`200`/`201`), invalid payloads (`422`), missing IDs (`404`), and cross-user requests (`403`) against the Next.js server.
4. **Build & Regression Verification:**
   - `npx tsc --noEmit`
   - `npm run test:auth` (Phase 2 15/15 regression check)
   - `npm run build` (`prisma generate && next build`)

---

## 9. IMPLEMENTATION ORDER (PHASE 3.2+)

1. **Step 1 — Shared Auth Guard & Validation Layer:**
   - Create `src/lib/authGuard.ts` (`requireAuth(req)`) and `src/lib/validation/tripSchemas.ts` (Zod schemas + UUID param validator).
2. **Step 2 — Core Domain Services (`src/lib/services/`):**
   - Implement `tripService.ts` (CRUD + transactional `TripDays` & `Budgets` initialization).
   - Implement `tripDayService.ts` (Day CRUD + safe re-sequencing).
   - Implement `activityService.ts` (Activity CRUD + transitive ownership checks).
   - Implement `budgetService.ts` & `expenseService.ts` (Budget upsert + Expense CRUD + summaries).
3. **Step 3 — Next.js App Router API Endpoints (`src/app/api/`):**
   - Implement `/api/trips/route.ts` and `/api/trips/[tripId]/route.ts`.
   - Implement `/api/trips/[tripId]/days/route.ts` and `/api/days/[dayId]/route.ts`.
   - Implement `/api/days/[dayId]/activities/route.ts` and `/api/activities/[activityId]/route.ts`.
   - Implement `/api/trips/[tripId]/budget/route.ts`.
   - Implement `/api/trips/[tripId]/expenses/route.ts` and `/api/expenses/[expenseId]/route.ts`.
4. **Step 4 — Real Database & API Verification:**
   - Run `scripts/test-trips-db.js`, `npm run test:auth`, `npx tsc --noEmit`, and `npm run build` before wiring frontend.
5. **Step 5 — Frontend Integration (Synchronizing `public/` and Root):**
   - Update `profile.html` & `js/profile.js` (Trip Dashboard).
   - Update `planner.html` & `js/planner.js` (Trip creation/loading + Day & Activity CRUD UI).
   - Update `budget.html` & `js/budget.js` (Trip Budget persistence + Expense Ledger UI).
6. **Step 6 — End-to-End Verification & Phase 3 Completion Report.**

---

## 10. POTENTIAL RISKS AND COMPATIBILITY ISSUES

| Risk / Issue | Impact | Mitigation Strategy |
| :--- | :--- | :--- |
| **Root vs. `public/` File Drift** | Editing `public/js/planner.js` without updating root `js/planner.js` (or vice versa) causes inconsistencies between Next.js (`public/`) and static inspection. | Update `public/` and root HTML/JS files identically in lockstep during Phase 3.2, and verify via file hash/diff checks. |
| **Next.js 15 Dynamic `params` Typing** | In Next.js 15 App Router, route handler `context.params` is a `Promise<{ ... }>` (`await context.params`), unlike Next.js 14 synchronous `params`. | Strictly type `{ params }: { params: Promise<{ tripId: string }> }` and `await params` in every dynamic route handler; verify with `npx tsc --noEmit` and `npm run build`. |
| **`TripDays` Unique Constraint Collisions** | Reordering or inserting a `dayNumber` into `TripDays` can violate `@@unique([tripId, dayNumber])` mid-transaction. | Perform day deletion before decrementing higher `dayNumber` rows in ascending order inside `prisma.$transaction`, or use a two-phase negative offset when reordering. |
| **Cross-Currency Expense Aggregation** | Logging an expense in `EUR` against a `USD` trip budget would skew simple sums without FX rates (FX APIs arrive in a later phase). | Enforce or clearly flag currency matching against `Trips.currency` (defaulting `Expenses.currency` and `Budgets.currency` to the parent trip's `currency`), and group totals by currency if mixed. |
| **Serverless PgBouncer Transaction Limits** | Long-running or overly chatty interactive transactions over Supabase Transaction Pooler (`:6543`) can timeout. | Keep `prisma.$transaction` blocks concise (batch `createMany` for `TripDays`) and ensure `connection_limit=10` and `pgbouncer=true` remain configured. |
| **DOM XSS via `innerHTML`** | User-supplied trip titles, activity names, or expense descriptions rendered via `innerHTML` risk script injection. | Sanitize all dynamic text with `textContent` or a dedicated `escapeHtml()` helper across `profile.js`, `planner.js`, and `budget.js`. |

---

**Audit Status:** Complete. No application code or database schema files were modified during Phase 3.1.  
**Next Step:** Ready to proceed to **Phase 3.2 (Core Trip Management Implementation)** upon your approval.
