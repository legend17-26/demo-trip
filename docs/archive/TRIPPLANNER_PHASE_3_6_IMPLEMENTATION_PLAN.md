# TRIPPLANNER 2.0 – PHASE 3.6: FRONTEND AUDIT & INTEGRATION PLAN

**Document ID:** TP2-PHASE-3.6-PLAN  
**Date:** November 11, 2026  
**Scope:** End-to-End Frontend Integration (`profile.html`, `planner.html`, `budget.html`, `login.html`, shared navbar/utilities)  
**Target Repository:** `c:\Users\ADMIN\Downloads\Hustle\trip planner`  

---

## 1. FRONTEND CODEBASE AUDIT

### 1.1 Inspected Pages, Styles, and Scripts
All static frontend assets exist in `public/` (served directly by Next.js 15 at `/<filename>`) and are mirrored in the repository root:

| View / Asset | Current Functionality | Incomplete / Missing Interactions & Issues Found |
| :--- | :--- | :--- |
| `public/profile.html` + `public/js/profile.js` | Verifies `/api/auth/me` on load (redirects to `login.html` if 401); fetches `/api/profile`; populates `#profile-name`, `#profile-username`, `#profile-email`, `#profile-pace`, `#stat-trips`, `#stat-budget`, `#stat-countries`; submits `PUT /api/profile`. | 1. `#profile-email` is editable even though `PUT /api/profile` does not update email.<br>2. `preferredCurrency`, `preferredTravelStyle`, and `profileImage` exist in `UserProfile` / `PUT /api/profile` but are not exposed in UI.<br>3. Uses `alert()` instead of inline notification banners.<br>4. No mobile/tablet responsive `@media` rules for `.profile-workspace`, `.stats-row`, or `.form-grid`.<br>5. Does not show the user's Trips list or quick links to Planner/Budget. |
| `public/planner.html` + `public/js/planner.js` | Sticky split layout with `#itineraryForm` (`#dest-input`, `#days-input`, `#budget-input`, `#type-input`, `.interest-chip`, `#output-canvas`); reads `?dest=` or `?query=` into `#dest-input`; CSS classes `.day-card`, `.day-title`, `.timeline-item`, `.timeline-time` already styled. | 1. `generateItinerary()` only prints a static placeholder ("Connect your Gemini API Key in Phase 3").<br>2. No Trip list sidebar/selector, no Trip creation (`POST /api/trips`), editing (`PATCH`), or deletion (`DELETE`).<br>3. Missing fields required by `Trips` model (`tripName`, `country`, `startDate`, `endDate`, `numberOfTravellers`, `estimatedBudget`, `currency`, `status`).<br>4. No Day CRUD (`POST /api/trips/[tripId]/days`, `PATCH`/`DELETE /api/days/[dayId]`, `PUT .../reorder`) or Activity CRUD (`GET`/`POST /api/days/[dayId]/activities`, `GET`/`PATCH`/`DELETE /api/activities/[activityId]`).<br>5. Does not load `js/app.js` or check auth state. |
| `public/budget.html` + `public/js/budget.js` | Client-side calculator with `#input-limit`, `#exp-hotel`, `#exp-flight`, `#exp-food`, `#exp-transport`, `#exp-shopping`, `#exp-extra`, `#val-total`, `#val-spent`, `#val-remaining`, `#pie-svg` donut chart, `#chart-legend`. | 1. Operates solely on hardcoded USD defaults (`3000`, `850`, `620`, etc.).<br>2. No Trip selector (`GET /api/trips` / `?tripId=...`).<br>3. Not wired to `GET`/`PUT /api/trips/[tripId]/budget` (including `activitiesCost` and backend-calculated `utilizationPercentage`, `remainingBudget`, `isOverBudget`, `categoryBreakdown`).<br>4. No Expense Tracking Ledger UI wired to `GET`/`POST /api/trips/[tripId]/expenses` and `GET`/`PATCH`/`DELETE /api/expenses/[expenseId]`.<br>5. Currency hardcoded to `$` (`formatCurrency` uses 0 fraction digits). |
| `public/js/app.js` + `public/css/style.css` | `syncNavbarAuthState()` checks `/api/auth/me`; `executeGlobalLogout()` posts `/api/auth/logout`; `handleSearch()` routes to `search.html`. | 1. `syncNavbarAuthState()` interpolates `firstName` directly into `innerHTML` (XSS risk).<br>2. Subpages (`planner.html`, `budget.html`, `search.html`, `map.html`, `recommendations.html`, `chatbot.html`) do not include `js/app.js`.<br>3. On mobile (`<= 768px`), `.nav-links { display: none; }` hides navigation with no hamburger toggle button. |
| `public/login.html` + `public/js/auth.js` | Dual-mode slider connected to `/api/auth/login`, `/api/auth/register`, and `/api/auth/me`; in-card `#auth-feedback-banner`. | `redirectTarget = urlParams.get('redirect') || 'profile.html'` does not sanitize external URLs (open-redirect risk if `?redirect=https://...`). |
| `public/index.html`, `search.html`, `map.html`, `recommendations.html`, `chatbot.html` | Landing page, 32-city mock search (`?dest=` redirect), Bengaluru Leaflet mock map, 6-item mock deals, keyword mock chatbot. | Out of scope for Phase 3.6 APIs (Phase 4+ external integrations), except ensuring navbar auth sync & mobile navigation work consistently across shared `css/style.css` / `js/app.js`. |

---

## 2. FEATURE-TO-API MAPPING

### 2.1 Profile Interface (`public/profile.html` & `public/js/profile.js`)
| UI Feature | Backend Endpoint |
| :--- | :--- |
| Session verification & redirect if unauthenticated | `GET /api/auth/me` |
| Load user details, preferences & computed trip stats | `GET /api/profile` |
| Save name, username, avatar, currency, pace, travel style | `PUT /api/profile` |
| Display user's saved trips quick-overview & quick delete | `GET /api/trips`, `DELETE /api/trips/[tripId]` |
| Logout action | `POST /api/auth/logout` |

### 2.2 Trip Planner Interface (`public/planner.html` & `public/js/planner.js`)
| UI Feature | Backend Endpoint |
| :--- | :--- |
| Auth status check & session prompt if guest | `GET /api/auth/me` |
| List logged-in user's trips (filter/select `?tripId=...`) | `GET /api/trips` |
| Create a new trip (auto-generates Day 1..N & Budget) | `POST /api/trips` |
| Load selected trip with ordered days & activities | `GET /api/trips/[tripId]` |
| Edit trip details (name, destination, country, dates, travellers, type, tier, budget, currency, status) | `PATCH /api/trips/[tripId]` |
| Delete trip (with confirmation modal/dialog) | `DELETE /api/trips/[tripId]` |
| Refresh days list | `GET /api/trips/[tripId]/days` |
| Add a new itinerary day | `POST /api/trips/[tripId]/days` |
| Edit day title, date, description | `PATCH /api/days/[dayId]` |
| Delete day (with confirmation; re-sequences remaining days) | `DELETE /api/days/[dayId]` |
| Move day up / down (sequential reorder) | `PUT /api/trips/[tripId]/days/reorder` |
| Refresh activities for a day | `GET /api/days/[dayId]/activities` |
| Add activity to a day | `POST /api/days/[dayId]/activities` |
| Inspect / load activity into edit form | `GET /api/activities/[activityId]` |
| Update activity (name, location, times, cost, category, description) | `PATCH /api/activities/[activityId]` |
| Delete activity (with confirmation) | `DELETE /api/activities/[activityId]` |

### 2.3 Budget & Expense Interface (`public/budget.html` & `public/js/budget.js`)
| UI Feature | Backend Endpoint |
| :--- | :--- |
| Auth status check & trip selector population | `GET /api/auth/me`, `GET /api/trips` |
| Load backend-calculated allocated budget, actual spending, remaining balance, utilization %, category breakdown, over-budget status & planned activity cost | `GET /api/trips/[tripId]/budget` |
| Save/update 7 category allocations & currency | `PUT /api/trips/[tripId]/budget` |
| List, filter (by category), and sort expenses | `GET /api/trips/[tripId]/expenses` |
| Add new expense (`hotel`, `flight`, `food`, `transport`, `shopping`, `activities`, `extra`) | `POST /api/trips/[tripId]/expenses` |
| Load single expense for editing | `GET /api/expenses/[expenseId]` |
| Save edited expense | `PATCH /api/expenses/[expenseId]` |
| Delete expense (with confirmation) | `DELETE /api/expenses/[expenseId]` |

---

## 3. AUTHENTICATION, SECURITY & RELIABILITY PLAN

1. **Cookie-Based Authentication:** Every API `fetch()` uses `credentials: 'include'` so the `HttpOnly` `tp_session` cookie is transmitted automatically. No user ID is stored in `localStorage` or trusted from client payloads.
2. **401 Handling:** If any protected API returns `401`, the frontend clears stale view state and guides/redirects to `login.html?redirect=<safeRelativePath>`.
3. **Open-Redirect Hardening (`js/auth.js`):** Validate `?redirect=` values to allow only relative same-origin filenames/paths (`index.html`, `planner.html`, `budget.html`, `profile.html`, etc.).
4. **XSS-Safe Rendering:** Replace raw HTML template interpolations of user-supplied text (`fullName`, `tripName`, `destination`, `title`, `activityName`, `location`, `description`) with `escapeHtml()` or `document.createElement` + `textContent`.
5. **Double-Submission Prevention:** Disable submit/action buttons and display loading labels while async requests are in flight (`isSubmitting` guards).
6. **Backend-Derived Financial Truth (`budget.js`):** When a trip is loaded from the backend, render `summary.totalAllocatedBudget`, `summary.totalActualExpenses`, `summary.remainingBudget`, `summary.utilizationPercentage`, `summary.isOverBudget`, and `actualSpending.byCategory` directly from `/api/trips/[tripId]/budget` rather than duplicating monetary arithmetic in JS. Preserve standalone client preview mode only when unauthenticated (`oninput="calculateFinancials()"`).
7. **Mirror Synchronization:** Keep root HTML/CSS/JS files (`*.html`, `css/style.css`, `js/*.js`) and `public/` copies 100% identical.

---

## 4. IMPLEMENTATION ORDER & TESTING PLAN

1. **Shared Foundation:** Create `public/js/ui-utils.js` (HTML escaping, safe currency formatting via `Intl.NumberFormat` respecting JPY 0-decimal vs USD/EUR 2-decimal precision, date formatting, inline toast/banner notifications, API fetch wrapper with 401 handling) + responsive mobile navbar toggle in `public/css/style.css` & `public/js/app.js` + open-redirect fix in `public/js/auth.js`.
2. **Profile Integration:** Upgrade `public/profile.html` & `public/js/profile.js` (read-only email, currency/travel style/avatar fields, inline alerts, Trips dashboard section, mobile responsive rules).
3. **Planner Integration:** Upgrade `public/planner.html` & `public/js/planner.js` (Trip selector/switcher + Create/Edit/Delete Trip + Day CRUD & Up/Down Reorder + Activity CRUD + loading/empty/error states).
4. **Budget Integration:** Upgrade `public/budget.html` & `public/js/budget.js` (Trip selector, backend-driven metrics & SVG chart, 7-category budget allocation persistence including `activitiesCost`, Utilization % bar & Over-Budget banner, Expense Ledger CRUD with category filter/sort & currency validation).
5. **Root Synchronization:** Copy updated `public/*` assets back to repository root (`*.html`, `css/`, `js/`) so both stay identical.
6. **Verification:**
   - Create `scripts/test-frontend.js` (`npm run test:frontend`) verifying: static asset parity between root and `public/`, DOM contract IDs, XSS protection/no unsafe patterns, and full end-to-end API flows corresponding to all UI operations (login/session persistence, profile update, trip/day/activity CRUD & reorder, budget/expense CRUD & utilization recalculation, currency mismatch rejection, and User A/B isolation).
   - Run `npx tsc --noEmit`, `npm run test:auth`, `npm run test:trips`, `npm run test:days`, `npm run test:activities`, `npm run test:budget`, `npm run test:expenses`, `npm run test:frontend`, `npm run verify:db`, and `npm run build`.
