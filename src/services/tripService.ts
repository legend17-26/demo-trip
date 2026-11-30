import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { verifyOwnership } from "@/lib/services/profileService";
import {
  CreateTripInput,
  ListTripsQuery,
  UpdateTripInput,
} from "@/lib/validation/tripSchemas";

export class TripServiceError extends Error {
  code: string;
  statusCode: number;

  constructor(message: string, code = "TRIP_ERROR", statusCode = 400) {
    super(message);
    this.name = "TripServiceError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function computeInitialDaysCount(
  startDate?: Date | null,
  endDate?: Date | null,
  explicitDays?: number
): number {
  if (explicitDays !== undefined) {
    return explicitDays;
  }
  if (startDate && endDate) {
    const startUtc = Date.UTC(
      startDate.getUTCFullYear(),
      startDate.getUTCMonth(),
      startDate.getUTCDate()
    );
    const endUtc = Date.UTC(
      endDate.getUTCFullYear(),
      endDate.getUTCMonth(),
      endDate.getUTCDate()
    );
    const diffDays = Math.floor((endUtc - startUtc) / MS_PER_DAY) + 1;
    if (diffDays > 30) {
      throw new TripServiceError(
        "Trip duration derived from start and end dates cannot exceed 30 days",
        "INVALID_DURATION",
        422
      );
    }
    return Math.max(1, diffDays);
  }
  return 3;
}

function addDaysUtc(baseDate: Date, offsetDays: number): Date {
  return new Date(baseDate.getTime() + offsetDays * MS_PER_DAY);
}

/**
 * Lists all trips owned by the authenticated user with optional filtering and sorting.
 */
export async function listUserTrips(userId: string, query: ListTripsQuery) {
  const where: Prisma.TripsWhereInput = {
    userId,
  };

  if (query.status) {
    where.status = query.status;
  }

  if (query.search) {
    where.OR = [
      { tripName: { contains: query.search, mode: "insensitive" } },
      { destination: { contains: query.search, mode: "insensitive" } },
      { country: { contains: query.search, mode: "insensitive" } },
    ];
  }

  const orderBy: Prisma.TripsOrderByWithRelationInput = {
    [query.sortBy]: query.order,
  };

  return await prisma.trips.findMany({
    where,
    orderBy,
    include: {
      budget: true,
      _count: {
        select: {
          tripDays: true,
          expenses: true,
        },
      },
    },
  });
}

/**
 * Atomically creates a new Trip, initializes TripDays (Day 1..N), and creates a default Budgets row.
 */
export async function createTrip(userId: string, input: CreateTripInput) {
  const numberOfDays = computeInitialDaysCount(
    input.startDate,
    input.endDate,
    input.numberOfDays
  );

  const dayRows = Array.from({ length: numberOfDays }, (_, idx) => {
    const dayNumber = idx + 1;
    return {
      dayNumber,
      date: input.startDate ? addDaysUtc(input.startDate, idx) : null,
      title: `Day ${dayNumber}`,
      description: null,
    };
  });

  return await prisma.trips.create({
    data: {
      userId,
      tripName: input.tripName,
      destination: input.destination,
      country: input.country,
      startDate: input.startDate ?? null,
      endDate: input.endDate ?? null,
      numberOfDays,
      numberOfTravellers: input.numberOfTravellers,
      travelType: input.travelType,
      budgetTier: input.budgetTier,
      estimatedBudget: input.estimatedBudget,
      currency: input.currency,
      status: input.status,
      tripDays: {
        create: dayRows,
      },
      budget: {
        create: {
          totalEstimatedCost: input.estimatedBudget,
          currency: input.currency,
        },
      },
    },
    include: {
      tripDays: {
        orderBy: { dayNumber: "asc" },
        include: {
          activities: {
            orderBy: [{ startTime: "asc" }, { id: "asc" }],
          },
        },
      },
      budget: true,
      _count: {
        select: {
          tripDays: true,
          expenses: true,
        },
      },
    },
  });
}

/**
 * Fetches full details for a single trip after verifying strict ownership.
 */
export async function getTripByIdForUser(
  tripId: string,
  authenticatedUserId: string
) {
  const trip = await prisma.trips.findUnique({
    where: { id: tripId },
    include: {
      tripDays: {
        orderBy: { dayNumber: "asc" },
        include: {
          activities: {
            orderBy: [{ startTime: "asc" }, { id: "asc" }],
          },
        },
      },
      budget: true,
      expenses: {
        orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
      },
      _count: {
        select: {
          tripDays: true,
          expenses: true,
        },
      },
    },
  });

  if (!trip) {
    throw new TripServiceError("Trip not found", "TRIP_NOT_FOUND", 404);
  }

  verifyOwnership(trip.userId, authenticatedUserId);

  return trip;
}

/**
 * Updates permitted fields of an existing trip after verifying ownership.
 * Never modifies userId or deletes existing TripDays/Activities.
 */
export async function updateTripForUser(
  tripId: string,
  authenticatedUserId: string,
  input: UpdateTripInput
) {
  return await prisma.$transaction(async (tx) => {
    const existing = await tx.trips.findUnique({
      where: { id: tripId },
      include: {
        tripDays: {
          select: { dayNumber: true },
          orderBy: { dayNumber: "desc" },
        },
        budget: {
          select: { id: true },
        },
      },
    });

    if (!existing) {
      throw new TripServiceError("Trip not found", "TRIP_NOT_FOUND", 404);
    }

    verifyOwnership(existing.userId, authenticatedUserId);

    const effectiveStart =
      input.startDate !== undefined ? input.startDate : existing.startDate;
    const effectiveEnd =
      input.endDate !== undefined ? input.endDate : existing.endDate;

    if (
      effectiveStart &&
      effectiveEnd &&
      effectiveEnd.getTime() < effectiveStart.getTime()
    ) {
      throw new TripServiceError(
        "End date cannot be earlier than start date",
        "INVALID_DATE_RANGE",
        422
      );
    }

    const updateData: Prisma.TripsUpdateInput = {};
    if (input.tripName !== undefined) updateData.tripName = input.tripName;
    if (input.destination !== undefined) updateData.destination = input.destination;
    if (input.country !== undefined) updateData.country = input.country;
    if (input.startDate !== undefined) updateData.startDate = input.startDate;
    if (input.endDate !== undefined) updateData.endDate = input.endDate;
    if (input.numberOfDays !== undefined) updateData.numberOfDays = input.numberOfDays;
    if (input.numberOfTravellers !== undefined)
      updateData.numberOfTravellers = input.numberOfTravellers;
    if (input.travelType !== undefined) updateData.travelType = input.travelType;
    if (input.budgetTier !== undefined) updateData.budgetTier = input.budgetTier;
    if (input.estimatedBudget !== undefined)
      updateData.estimatedBudget = input.estimatedBudget;
    if (input.currency !== undefined) updateData.currency = input.currency;
    if (input.status !== undefined) updateData.status = input.status;

    await tx.trips.update({
      where: { id: tripId },
      data: updateData,
    });

    // If numberOfDays increased, add missing TripDays safely without deleting existing days
    if (input.numberOfDays !== undefined) {
      const currentMaxDay = existing.tripDays[0]?.dayNumber ?? 0;
      if (input.numberOfDays > currentMaxDay) {
        const extraDays = [];
        for (let d = currentMaxDay + 1; d <= input.numberOfDays; d++) {
          extraDays.push({
            tripId,
            dayNumber: d,
            date: effectiveStart ? addDaysUtc(effectiveStart, d - 1) : null,
            title: `Day ${d}`,
            description: null,
          });
        }
        await tx.tripDays.createMany({ data: extraDays });
      }
    }

    if (input.currency !== undefined && existing.budget) {
      await tx.budgets.update({
        where: { tripId },
        data: { currency: input.currency },
      });
    }

    return await tx.trips.findUniqueOrThrow({
      where: { id: tripId },
      include: {
        tripDays: {
          orderBy: { dayNumber: "asc" },
          include: {
            activities: {
              orderBy: [{ startTime: "asc" }, { id: "asc" }],
            },
          },
        },
        budget: true,
        _count: {
          select: {
            tripDays: true,
            expenses: true,
          },
        },
      },
    });
  });
}

/**
 * Safely deletes a trip owned by the authenticated user.
 * Relies on PostgreSQL ON DELETE CASCADE for TripDays, Activities, Budgets, and Expenses.
 */
export async function deleteTripForUser(
  tripId: string,
  authenticatedUserId: string
) {
  return await prisma.$transaction(async (tx) => {
    const existing = await tx.trips.findUnique({
      where: { id: tripId },
      select: {
        id: true,
        userId: true,
        tripName: true,
      },
    });

    if (!existing) {
      throw new TripServiceError("Trip not found", "TRIP_NOT_FOUND", 404);
    }

    verifyOwnership(existing.userId, authenticatedUserId);

    await tx.trips.delete({
      where: { id: tripId },
    });

    return {
      deleted: true,
      tripId: existing.id,
      tripName: existing.tripName,
    };
  });
}
