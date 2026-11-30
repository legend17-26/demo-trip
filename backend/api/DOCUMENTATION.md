# TripPlanner 2.0 – API Endpoints Master Catalog

This catalog documents all 24 production API endpoints in the Next.js 15 App Router architecture.

## Endpoint Directory & Summary

| Route # | Endpoint Path | HTTP Method | Auth Required | Purpose | Handler File |
|:---:|---|:---:|:---:|---|---|
| 1 | `/api/health` | GET | No | System health check and uptime monitor. | `src/app/api/health/route.ts` |
| 2 | `/api/auth/register` | POST | No | Creates a new user account with Argon2id password hash. | `src/app/api/auth/register/route.ts` |
| 3 | `/api/auth/login` | POST | No | Authenticates credentials and sets `tp_session` cookie. | `src/app/api/auth/login/route.ts` |
| 4 | `/api/auth/me` | GET | Yes | Retrieves the currently authenticated user's session profile. | `src/app/api/auth/me/route.ts` |
| 5 | `/api/auth/logout` | POST | Yes | Revokes the active session token and clears auth cookie. | `src/app/api/auth/logout/route.ts` |
| 6 | `/api/profile` | GET | Yes | Retrieves user profile, preferences, and avatar. | `src/app/api/profile/route.ts` |
| 7 | `/api/profile` | PATCH | Yes | Updates display name, bio, avatar, and travel style. | `src/app/api/profile/route.ts` |
| 8 | `/api/trips` | GET | Yes | Lists all trips belonging to the authenticated user. | `src/app/api/trips/route.ts` |
| 9 | `/api/trips` | POST | Yes | Creates a new trip with title, dates, and destination. | `src/app/api/trips/route.ts` |
| 10 | `/api/trips/[tripId]` | GET | Yes | Retrieves full trip details including days and activities. | `src/app/api/trips/[tripId]/route.ts` |
| 11 | `/api/trips/[tripId]` | PATCH | Yes | Updates trip metadata (destination, title, date range). | `src/app/api/trips/[tripId]/route.ts` |
| 12 | `/api/trips/[tripId]` | DELETE | Yes | Soft or hard deletes a trip with all cascading entities. | `src/app/api/trips/[tripId]/route.ts` |
| 13 | `/api/trips/[tripId]/days` | GET | Yes | Lists all scheduled days for a trip in sequential order. | `src/app/api/trips/[tripId]/days/route.ts` |
| 14 | `/api/trips/[tripId]/days` | POST | Yes | Adds a new day to the trip itinerary. | `src/app/api/trips/[tripId]/days/route.ts` |
| 15 | `/api/trips/[tripId]/days/reorder` | PUT | Yes | Atomically updates the ordering sequence of trip days. | `src/app/api/trips/[tripId]/days/reorder/route.ts` |
| 16 | `/api/days/[dayId]` | PATCH | Yes | Updates specific day notes or date. | `src/app/api/days/[dayId]/route.ts` |
| 17 | `/api/days/[dayId]` | DELETE | Yes | Deletes an itinerary day and reindexes remaining days. | `src/app/api/days/[dayId]/route.ts` |
| 18 | `/api/days/[dayId]/activities` | GET | Yes | Retrieves all scheduled activities for a day. | `src/app/api/days/[dayId]/activities/route.ts` |
| 19 | `/api/days/[dayId]/activities` | POST | Yes | Adds a new activity with time slot, cost, and location. | `src/app/api/days/[dayId]/activities/route.ts` |
| 20 | `/api/activities/[activityId]` | PATCH | Yes | Updates an existing activity's details or schedule. | `src/app/api/activities/[activityId]/route.ts` |
| 21 | `/api/activities/[activityId]` | DELETE | Yes | Removes an activity from a day itinerary. | `src/app/api/activities/[activityId]/route.ts` |
| 22 | `/api/trips/[tripId]/budget` | GET | Yes | Retrieves the overall budget, spent amount, and breakdown. | `src/app/api/trips/[tripId]/budget/route.ts` |
| 23 | `/api/trips/[tripId]/budget` | PUT | Yes | Sets or updates the total budget target for a trip. | `src/app/api/trips/[tripId]/budget/route.ts` |
| 24 | `/api/trips/[tripId]/expenses` | GET | Yes | Lists all logged expenses for a trip across categories. | `src/app/api/trips/[tripId]/expenses/route.ts` |
| 25 | `/api/trips/[tripId]/expenses` | POST | Yes | Logs a new expense item against the trip budget. | `src/app/api/trips/[tripId]/expenses/route.ts` |
| 26 | `/api/expenses/[expenseId]` | PATCH | Yes | Updates an individual expense amount, category, or note. | `src/app/api/expenses/[expenseId]/route.ts` |
| 27 | `/api/expenses/[expenseId]` | DELETE | Yes | Deletes an expense item and adjusts trip spent totals. | `src/app/api/expenses/[expenseId]/route.ts` |
| 28 | `/api/saved-places` | GET | Yes | Lists all saved destination bookmarks for the user. | `src/app/api/saved-places/route.ts` |
| 29 | `/api/saved-places` | POST | Yes | Bookmarks a new place with geographic coordinates. | `src/app/api/saved-places/route.ts` |
| 30 | `/api/saved-places/[placeId]` | DELETE | Yes | Removes a saved place bookmark (ownership verified). | `src/app/api/saved-places/[placeId]/route.ts` |
| 31 | `/api/geo/countries` | GET | No | Returns full ISO 3166 dataset with country names & flags. | `src/app/api/geo/countries/route.ts` |
| 32 | `/api/geo/countries/[countryCode]/regions` | GET | No | Returns administrative regions/states for a given country. | `src/app/api/geo/countries/[countryCode]/regions/route.ts` |
| 33 | `/api/geo/cities` | GET | No | Returns cities within a country and optional region filter. | `src/app/api/geo/cities/route.ts` |
| 34 | `/api/geo/search` | GET | No | Fast destination autocomplete query with ranking. | `src/app/api/geo/search/route.ts` |
| 35 | `/api/geo/discover` | GET | No | Live attraction discovery with Geoapify / OpenTravel. | `src/app/api/geo/discover/route.ts` |
| 36 | `/api/geo/images` | GET | No | Verified destination image discovery & attribution. | `src/app/api/geo/images/route.ts` |

*(Note: Several route files export multiple HTTP methods such as GET, POST, PATCH, and DELETE, totaling 24 discrete route handler files and 36 distinct HTTP verb endpoints).*
