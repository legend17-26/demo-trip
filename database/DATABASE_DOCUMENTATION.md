# TripPlanner 2.0 – Database Architecture & Supabase Integration

## 1. Architecture Overview

TripPlanner 2.0 leverages **Supabase PostgreSQL 17** managed cloud database via the **Prisma ORM (v5.22.0)** client. Connection pooling and transaction modes are configured for high-concurrency serverless execution in Next.js App Router.

### Directory Boundaries & Immutability Rules
- **Prisma Schema**: `prisma/schema.prisma` (Active schema file required by Prisma CLI)
- **Migrations Directory**: `prisma/migrations/` (Active linear SQL migrations)
- **Database Client Singleton**: `src/lib/prisma.ts`
- **Documentation & Entity Catalog Hub**: `database/DATABASE_DOCUMENTATION.md`

> **STRICT DATABASE IMMUTABILITY RULES**:
> 1. Never run `prisma db push` on production Supabase (could alter schema or wipe production data).
> 2. Never delete database tables or truncate records during maintenance tasks.
> 3. Schema changes MUST go through versioned migrations (`prisma migrate dev`).
> 4. Keep `prisma/schema.prisma` at its canonical location to preserve Prisma CLI compatibility.

---

## 2. Supabase Connection Configuration

TripPlanner 2.0 uses two distinct database connection URLs configured in `.env`:

1. **`DATABASE_URL` (Transaction Pooler - Port 6543)**
   - Used by application runtime in `src/lib/prisma.ts`.
   - Connects to Supabase Supavisor pooler in transaction mode.
   - Appends `?pgbouncer=true&connection_limit=10` to avoid connection pool exhaustion.

2. **`DIRECT_URL` (Direct Session Connection - Port 5432)**
   - Used exclusively by Prisma CLI for migrations and DDL statements:
     ```prisma
     datasource db {
       provider  = "postgresql"
       url       = env("DATABASE_URL")
       directUrl = env("DIRECT_URL")
     }
     ```

---

## 3. Database Entities & Relational Schema (11 Tables)

```mermaid
erDiagram
    Users ||--o| UserProfile : "has profile"
    Users ||--o{ Sessions : "has sessions"
    Users ||--o{ Trips : "owns trips"
    Users ||--o{ SavedPlaces : "bookmarks"
    Users ||--o{ ChatConversations : "participates"
    Trips ||--o{ TripDays : "contains days"
    Trips ||--o| Budgets : "has budget"
    Trips ||--o{ Expenses : "tracks expenses"
    TripDays ||--o{ Activities : "schedules activities"
    ChatConversations ||--o{ ChatMessages : "contains messages"
```

### 1. `Users`
- **Purpose**: Core user identity, credentials, and account status.
- **Fields**:
  - `id` (String, UUID, PK): Primary key.
  - `email` (String, Unique): Normalized lowercase email address.
  - `username` (String, Unique): Alphanumeric user handle.
  - `passwordHash` (String): Argon2id password hash.
  - `name` (String?): User full display name.
  - `role` (String, Default: `"USER"`): Role-based access control (`"USER"`, `"ADMIN"`).
  - `isActive` (Boolean, Default: `true`): Account status flag.
  - `createdAt`, `updatedAt` (DateTime).
- **Relations**: 1:1 with `UserProfile`, 1:N with `Sessions`, `Trips`, `SavedPlaces`, `ChatConversations`.

### 2. `UserProfile`
- **Purpose**: Extended travel profile, personality settings, and preferences.
- **Fields**:
  - `id` (String, UUID, PK).
  - `userId` (String, Unique, FK -> `Users.id`, onDelete: Cascade).
  - `bio` (String?): Short user biography.
  - `avatarUrl` (String?): User avatar image path.
  - `homeCity`, `homeCountry` (String?): Origin location.
  - `preferredCurrency` (String, Default: `"USD"`).
  - `travelStyles` (String[], Default: `[]`): Travel preferences (e.g. `["adventure", "culture", "relaxation"]`).
  - `dietaryRestrictions` (String[], Default: `[]`).

### 3. `Sessions`
- **Purpose**: Stateful, revocable session tracking for authenticated users.
- **Fields**:
  - `id` (String, UUID, PK).
  - `userId` (String, FK -> `Users.id`, onDelete: Cascade).
  - `tokenHash` (String, Unique): HMAC-SHA256 hash of the 32-byte opaque session token.
  - `expiresAt` (DateTime): Expiration timestamp (7 days from issue).
  - `createdAt` (DateTime).
- **Indexes**: `@@index([userId])`, `@@index([tokenHash])`.

### 4. `Trips`
- **Purpose**: Root container for travel itineraries and travel planning.
- **Fields**:
  - `id` (String, UUID, PK).
  - `userId` (String, FK -> `Users.id`, onDelete: Cascade).
  - `title` (String): Trip title (e.g. "Summer in Kyoto").
  - `destination` (String): Primary destination name.
  - `country` (String?): Destination country.
  - `startDate`, `endDate` (DateTime): Date range.
  - `status` (String, Default: `"PLANNING"`): Trip state (`"PLANNING"`, `"ACTIVE"`, `"COMPLETED"`, `"ARCHIVED"`).
  - `coverImageUrl` (String?): Header destination photo URL.
  - `isPublic` (Boolean, Default: `false`).
- **Indexes**: `@@index([userId])`, `@@index([status])`.

### 5. `TripDays`
- **Purpose**: Individual sequential days within a trip.
- **Fields**:
  - `id` (String, UUID, PK).
  - `tripId` (String, FK -> `Trips.id`, onDelete: Cascade).
  - `dayNumber` (Int): 1-indexed sequential order within the trip.
  - `date` (DateTime?): Calendar date of the specific day.
  - `notes` (String?): Day overview or notes.
- **Constraints & Indexes**: `@@unique([tripId, dayNumber])`, `@@index([tripId])`.

### 6. `Activities`
- **Purpose**: Scheduled events, attractions, transport, or dining items for a day.
- **Fields**:
  - `id` (String, UUID, PK).
  - `dayId` (String, FK -> `TripDays.id`, onDelete: Cascade).
  - `title` (String): Activity name.
  - `category` (String, Default: `"sightseeing"`): Activity type.
  - `timeSlot` (String?): Morning, Afternoon, Evening, or exact time.
  - `cost` (Decimal, Default: `0.00`): Estimated/actual cost.
  - `currency` (String, Default: `"USD"`).
  - `location` (String?): Address or place name.
  - `latitude`, `longitude` (Float?): Coordinates for map plotting.
  - `notes` (String?).
- **Indexes**: `@@index([dayId])`.

### 7. `Budgets`
- **Purpose**: Financial limit configuration and currency settings for a trip.
- **Fields**:
  - `id` (String, UUID, PK).
  - `tripId` (String, Unique, FK -> `Trips.id`, onDelete: Cascade).
  - `totalBudget` (Decimal): Total planned expenditure limit.
  - `currency` (String, Default: `"USD"`).
  - `notes` (String?).

### 8. `Expenses`
- **Purpose**: Granular logged expenses against a trip.
- **Fields**:
  - `id` (String, UUID, PK).
  - `tripId` (String, FK -> `Trips.id`, onDelete: Cascade).
  - `amount` (Decimal): Expense value.
  - `currency` (String, Default: `"USD"`).
  - `category` (String): Category (`"accommodation"`, `"food"`, `"transport"`, `"activities"`, `"shopping"`, `"misc"`).
  - `date` (DateTime).
  - `description` (String?): Receipt note or item details.
- **Indexes**: `@@index([tripId])`, `@@index([category])`.

### 9. `SavedPlaces`
- **Purpose**: User-saved bookmarks of discovered destinations and attractions.
- **Fields**:
  - `id` (String, UUID, PK).
  - `userId` (String, FK -> `Users.id`, onDelete: Cascade).
  - `placeName` (String): Name of the attraction.
  - `location` (String?): Formatted location string.
  - `country` (String?): Country name.
  - `latitude`, `longitude` (Float): Coordinates.
  - `category` (String, Default: `"general"`).
  - `imageUrl` (String?): Verified photo URL.
- **Indexes**: `@@index([userId])`.

### 10. `ChatConversations`
- **Purpose**: Conversational AI assistant thread metadata.
- **Fields**:
  - `id` (String, UUID, PK).
  - `userId` (String, FK -> `Users.id`, onDelete: Cascade).
  - `title` (String, Default: `"New Conversation"`).
  - `createdAt`, `updatedAt` (DateTime).
- **Indexes**: `@@index([userId])`.

### 11. `ChatMessages`
- **Purpose**: Individual messages within a chat thread.
- **Fields**:
  - `id` (String, UUID, PK).
  - `conversationId` (String, FK -> `ChatConversations.id`, onDelete: Cascade).
  - `role` (String): Message sender (`"user"`, `"assistant"`, `"system"`).
  - `content` (String): Message text.
  - `createdAt` (DateTime).
- **Indexes**: `@@index([conversationId])`.

---

## 4. Safe Database Practices & Verification

- **Schema Check Command**: `npm run verify:db` (inspects all 11 tables and tests live read/write).
- **Prisma Client Generation**: `npm run prisma:generate` (recompiles TypeScript client types).
- **Migration Application**: `npm run prisma:deploy` (runs pending migrations safely without schema reset).
