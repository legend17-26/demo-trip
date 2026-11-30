# Shared Constants (`shared/constants/`)

## Purpose
This directory documents application-wide constants, cookie parameters, and configuration defaults.

## Runtime Location
The active runtime constants are defined in **`src/lib/constants.ts`**:
- `SESSION_COOKIE_NAME = "tp_session"`
- `SESSION_MAX_AGE_DAYS = 7`
- `SESSION_MAX_AGE_SECONDS = 604800` (7 * 24 * 60 * 60)
