# Backend Authentication & Security (`backend/authentication/`)

## Purpose
This directory documents the authentication architecture, cryptographic hashing, session management, and access control mechanisms used in TripPlanner 2.0.

## Implementation Files
- **`src/lib/auth.ts`**: Argon2id password hashing, opaque token generation, HMAC-SHA256 session token hashing, and cookie generation.
- **`src/lib/authGuard.ts`**: Server-side route guard (`requireAuth`) extracting sessions and rejecting unauthenticated requests with HTTP 401.
- **`src/middleware.ts`**: Edge routing guard enforcing session cookies on protected pages (such as `/profile.html`) and setting HTTP security headers (`nosniff`, `DENY`, `1; mode=block`).
- **`src/services/sessionService.ts`**: Database persistence layer for sessions.
- **`src/services/userService.ts`**: User credentials verification layer.

## Security Standards
1. **Argon2id Hashing**: High-memory-cost password hashing (`memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`) protecting against brute-force and GPU/ASIC attacks.
2. **Opaque Sessions with HMAC**: 32-byte cryptographic random hex tokens issued to clients; hashed with `SESSION_SECRET` via HMAC-SHA256 before storage in PostgreSQL. Compromise of database records does not grant session hijacking.
3. **HttpOnly Cookie**: Auth tokens are stored exclusively in `tp_session` HttpOnly, SameSite=Lax cookies, completely inaccessible to JavaScript execution, preventing XSS-based credential theft.
