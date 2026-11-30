# Backend Utilities (`backend/utilities/`)

## Purpose
This directory documents shared server-side utilities, helper libraries, and response formatters in TripPlanner 2.0.

## Implementation Files (`src/lib/`)
1. **`apiResponse.ts`**: Standardized JSON envelope functions:
   - `successResponse(data, status = 200)`
   - `errorResponse(message, status = 400, code = "BAD_REQUEST", details = null)`
2. **`prisma.ts`**: Supabase PostgreSQL PrismaClient singleton configured with logging and connection pool management.
3. **`money.ts`**: Floating-point precision handling and Decimal conversion utilities for budget calculations.
4. **`constants.ts`**: Server-wide constants for session lifetimes, cookie names, and defaults.
