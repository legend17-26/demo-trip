# Backend Validation Schemas (`backend/validation/`)

## Purpose
This directory documents the Zod validation schemas that protect TripPlanner 2.0 API routes from invalid, malformed, or hostile inputs.

## Implementation Files (`src/lib/validation/`)
1. **`authSchemas.ts`**:
   - `registerSchema`: Email format, username regex (`^[a-zA-Z0-9_-]{3,30}$`), password complexity (>= 8 characters).
   - `loginSchema`: Email/username identifier and password.
   - `passwordChangeSchema`: Current password and new password.
2. **`tripSchemas.ts`**:
   - `createTripSchema`: Title (1-100 chars), destination, start/end dates with date range coherence check (`endDate >= startDate`).
   - `updateTripSchema`: Partial trip updates.
3. **`daySchemas.ts`**:
   - `createDaySchema`: Positive `dayNumber`.
   - `reorderDaysSchema`: Array of day objects with sequential ordering indices.
4. **`activitySchemas.ts`**:
   - `createActivitySchema`: Title, category enum, cost (positive decimal), time slot, coordinates.
   - `updateActivitySchema`: Partial updates for scheduled activities.
5. **`budgetSchemas.ts`**:
   - `updateBudgetSchema`: Positive numerical total budget cap and currency code.
6. **`expenseSchemas.ts`**:
   - `createExpenseSchema`: Amount (> 0), category enum (`accommodation`, `food`, `transport`, `activities`, `shopping`, `misc`), date, currency.
7. **`geoSchemas.ts`**:
   - `geoSearchSchema`: Search query string, limit (1-50), country code.
   - `geoDiscoverSchema`: Latitude, longitude, radius in km (1-50), category filter, sort order.
