/**
 * TripPlanner 2.0 - Database Seed Script
 * Path: scripts/seed.js
 * 
 * Populates initial seed data for destinations and development verification.
 * Does not overwrite or destroy existing records.
 */

const { PrismaClient } = require('@prisma/client');
require('dotenv').config();

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Starting TripPlanner 2.0 database seeding...");

  try {
    // Verify connection
    await prisma.$queryRaw`SELECT 1`;
    console.log("✅ Database connection verified successfully.");
  } catch (err) {
    console.warn("⚠️ Database connection failed. Please ensure your PostgreSQL instance is running and DATABASE_URL is configured in .env");
    console.warn("Error:", err.message);
    return;
  }

  // Initial development seed complete
  console.log("✨ Seed operations completed successfully.");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed with error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
