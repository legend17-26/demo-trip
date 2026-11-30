# TripPlanner 2.0 API Documentation

All API endpoints are hosted at `/api/*` under Next.js 15 App Router (`src/app/api/**`).

## Core Endpoints

### 1. Authentication (`/api/auth`)
- `POST /api/auth/register` - Create new user account with Argon2id password hash.
- `POST /api/auth/login` - Authenticate credentials and issue HTTP-only `tp_session` cookie.
- `POST /api/auth/logout` - Revoke session and clear session cookie.
- `GET /api/auth/me` - Retrieve current authenticated session identity.

### 2. User Profile (`/api/profile`)
- `GET /api/profile` - Fetch profile, travel preferences, and stats.
- `PATCH /api/profile` - Update preferences (currency, travel style, pace, avatar).

### 3. Trips (`/api/trips`)
- `GET /api/trips` - List authenticated user's trips with pagination and search.
- `POST /api/trips` - Create a trip with initial days and budget.
- `GET /api/trips/[tripId]` - Fetch single trip details.
- `PATCH /api/trips/[tripId]` - Update trip details.
- `DELETE /api/trips/[tripId]` - Cascade delete trip, days, activities, and budget.

### 4. Itinerary Days (`/api/trips/[tripId]/days`)
- `GET /api/trips/[tripId]/days` - List days sorted chronologically.
- `POST /api/trips/[tripId]/days` - Add new day to trip.
- `PATCH /api/days/[dayId]` - Update day title, date, or notes.
- `DELETE /api/days/[dayId]` - Delete day and resequence subsequent days.
- `POST /api/trips/[tripId]/days/reorder` - Sequentially reorder itinerary days.

### 5. Activities (`/api/days/[dayId]/activities`)
- `GET /api/days/[dayId]/activities` - List day activities.
- `POST /api/days/[dayId]/activities` - Schedule new activity.
- `PATCH /api/activities/[activityId]` - Update activity details.
- `DELETE /api/activities/[activityId]` - Delete activity.

### 6. Budget & Expenses (`/api/trips/[tripId]/budget` & `/expenses`)
- `GET /api/trips/[tripId]/budget` - Compute financial utilization, totals, and category breakdown.
- `PUT /api/trips/[tripId]/budget` - Upsert trip budget amount and currency.
- `GET /api/trips/[tripId]/expenses` - List expenses.
- `POST /api/trips/[tripId]/expenses` - Record new expense with exact minor-unit math.
- `PATCH /api/expenses/[expenseId]` - Update expense.
- `DELETE /api/expenses/[expenseId]` - Delete expense.

### 7. Geographic Search & Discovery (`/api/geo`)
- `GET /api/geo/countries` - ISO 3166 dataset of 250 countries with flags.
- `GET /api/geo/countries/[countryCode]/regions` - Sub-national regions.
- `GET /api/geo/cities` - City autocomplete.
- `GET /api/geo/search` - Global autocomplete destination search with relevance ranking.
- `GET /api/geo/discover` - Radius-based attraction search (Geoapify + OpenTravel).
- `GET /api/geo/images` - Multi-source photo resolution and attribution.

### 8. Saved Places (`/api/saved-places`)
- `GET /api/saved-places` - List user's bookmarked places.
- `POST /api/saved-places` - Bookmark a place with coordinates.
- `DELETE /api/saved-places/[placeId]` - Remove bookmarked place.

### 9. Health (`/api/health`)
- `GET /api/health` - System health and environment readiness check.
