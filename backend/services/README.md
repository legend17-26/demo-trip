# Backend Business Services (`backend/services/`)

## Purpose
This directory documents the 10 decoupled business logic service modules that handle database persistence, business calculations, and domain operations for TripPlanner 2.0.

## Runtime Location
The active TypeScript service implementations reside at **`src/services/`** and are imported by route handlers in `src/app/api/`.

## Service Catalog
1. **`tripService.ts`**: Handles trip CRUD, user trip queries, destination assignments, date range updates, and cascade deletion.
2. **`dayService.ts`**: Manages trip days, sequential ordering, atomic batch reordering transactions, and notes.
3. **`activityService.ts`**: Schedules activities within days, updates time slots, cost estimates, coordinates, and ensures trip owner authorization.
4. **`budgetService.ts`**: Manages trip budget caps, total spent calculations, remaining balance, and category distribution percentages.
5. **`expenseService.ts`**: Logs categorized expenses, lists trip expenses, updates items, and recalculates budget totals.
6. **`profileService.ts`**: Manages user profiles, biographies, avatars, preferred currencies, and travel style tags.
7. **`savedPlaceService.ts`**: Bookmarks destination attractions with coordinates, checks bookmark status, and removes bookmarks.
8. **`sessionService.ts`**: Generates and persists HMAC-hashed session tokens, validates active sessions, and revokes sessions on logout.
9. **`userService.ts`**: Registers users with Argon2id password hashing, validates credentials on login, and updates passwords.
10. **`index.ts`**: Centralized barrel export exporting all 9 domain services.
