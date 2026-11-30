# Database Migrations Guide (`database/migrations/`)

## Purpose
This directory documents the database migration history, schema evolution, and deployment procedures for TripPlanner 2.0.

## Canonical Runtime Location
Active Prisma migration SQL files reside in **`prisma/migrations/`**. This location is mandated by the Prisma CLI.

## Migration Principles & Supabase Safety
1. **Zero Raw Schema Pushes**: Never run `prisma db push` on the production Supabase database. Schema changes must be tracked in versioned SQL migration scripts.
2. **Applying Migrations in Production**:
   ```bash
   npm run prisma:deploy
   ```
   This executes `prisma migrate deploy`, applying unapplied migrations without interactive prompts or data drops.
3. **Creating New Migrations (Development Only)**:
   ```bash
   npm run prisma:migrate -- --name descriptive_migration_name
   ```
4. **Validating Database State**:
   ```bash
   npm run verify:db
   ```
   Runs `scripts/verify-supabase-db.js`, checking that all 11 required tables exist, credentials are healthy, and read/write operations succeed.
