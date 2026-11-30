import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { verifyOwnership } from "@/lib/services/profileService";
import {
  CreateDayInput,
  UpdateDayInput,
} from "@/lib/validation/daySchemas";

export class DayServiceError extends Error {
  code: string;
  statusCode: number;

  constructor(message: string, code = "DAY_ERROR", statusCode = 400) {
    super(message);
    this.name = "DayServiceError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Lists all TripDays for an owned trip, ordered by dayNumber ascending.
 */
export async function listTripDaysForUser(
  tripId: string,
  authenticatedUserId: string
) {
  const trip = await prisma.trips.findUnique({
    where: { id: tripId },
    select: {
      id: true,
      userId: true,
    },
  });

  if (!trip) {
    throw new DayServiceError("Trip not found", "TRIP_NOT_FOUND", 404);
  }

  verifyOwnership(trip.userId, authenticatedUserId);

  return await prisma.tripDays.findMany({
    where: { tripId },
    orderBy: { dayNumber: "asc" },
    include: {
      activities: {
        orderBy: [{ startTime: "asc" }, { id: "asc" }],
      },
      _count: {
        select: {
          activities: true,
        },
      },
    },
  });
}

/**
 * Creates a new TripDay for an owned trip inside a transaction.
 * Automatically assigns the next sequential dayNumber if omitted, and prevents duplicates.
 */
export async function createTripDayForUser(
  tripId: string,
  authenticatedUserId: string,
  input: CreateDayInput
) {
  return await prisma.$transaction(async (tx) => {
    const trip = await tx.trips.findUnique({
      where: { id: tripId },
      select: {
        id: true,
        userId: true,
        startDate: true,
        tripDays: {
          select: { id: true, dayNumber: true },
          orderBy: { dayNumber: "desc" },
        },
      },
    });

    if (!trip) {
      throw new DayServiceError("Trip not found", "TRIP_NOT_FOUND", 404);
    }

    verifyOwnership(trip.userId, authenticatedUserId);

    if (trip.tripDays.length >= 30) {
      throw new DayServiceError(
        "A trip cannot have more than 30 days",
        "MAX_DAYS_EXCEEDED",
        422
      );
    }

    let targetDayNumber: number;
    if (input.dayNumber !== undefined) {
      const duplicate = trip.tripDays.some(
        (d) => d.dayNumber === input.dayNumber
      );
      if (duplicate) {
        throw new DayServiceError(
          `Day ${input.dayNumber} already exists in this trip`,
          "DUPLICATE_DAY_NUMBER",
          409
        );
      }
      targetDayNumber = input.dayNumber;
    } else {
      const currentMax = trip.tripDays[0]?.dayNumber ?? 0;
      targetDayNumber = currentMax + 1;
      if (targetDayNumber > 30) {
        throw new DayServiceError(
          "Day number cannot exceed 30",
          "MAX_DAYS_EXCEEDED",
          422
        );
      }
    }

    let resolvedDate: Date | null = null;
    if (input.date !== undefined) {
      resolvedDate = input.date;
    } else if (trip.startDate) {
      resolvedDate = new Date(
        trip.startDate.getTime() + (targetDayNumber - 1) * MS_PER_DAY
      );
    }

    const createdDay = await tx.tripDays.create({
      data: {
        tripId,
        dayNumber: targetDayNumber,
        date: resolvedDate,
        title: input.title,
        description: input.description ?? null,
      },
      include: {
        activities: {
          orderBy: [{ startTime: "asc" }, { id: "asc" }],
        },
        _count: {
          select: {
            activities: true,
          },
        },
      },
    });

    await tx.trips.update({
      where: { id: tripId },
      data: {
        numberOfDays: trip.tripDays.length + 1,
      },
    });

    return createdDay;
  }, { maxWait: 30000, timeout: 60000 });
}

/**
 * Updates permitted fields of a single TripDay after verifying parent trip ownership.
 */
export async function updateDayForUser(
  dayId: string,
  authenticatedUserId: string,
  input: UpdateDayInput
) {
  return await prisma.$transaction(async (tx) => {
    const existingDay = await tx.tripDays.findUnique({
      where: { id: dayId },
      include: {
        trip: {
          select: {
            id: true,
            userId: true,
          },
        },
      },
    });

    if (!existingDay) {
      throw new DayServiceError("Trip day not found", "DAY_NOT_FOUND", 404);
    }

    verifyOwnership(existingDay.trip.userId, authenticatedUserId);

    if (
      input.dayNumber !== undefined &&
      input.dayNumber !== existingDay.dayNumber
    ) {
      const conflictingDay = await tx.tripDays.findUnique({
        where: {
          tripId_dayNumber: {
            tripId: existingDay.tripId,
            dayNumber: input.dayNumber,
          },
        },
        select: { id: true },
      });

      if (conflictingDay) {
        throw new DayServiceError(
          `Day ${input.dayNumber} already exists in this trip`,
          "DUPLICATE_DAY_NUMBER",
          409
        );
      }
    }

    const updateData: Prisma.TripDaysUpdateInput = {};
    if (input.title !== undefined) updateData.title = input.title;
    if (input.description !== undefined) updateData.description = input.description;
    if (input.date !== undefined) updateData.date = input.date;
    if (input.dayNumber !== undefined) updateData.dayNumber = input.dayNumber;

    return await tx.tripDays.update({
      where: { id: dayId },
      data: updateData,
      include: {
        activities: {
          orderBy: [{ startTime: "asc" }, { id: "asc" }],
        },
        _count: {
          select: {
            activities: true,
          },
        },
      },
    });
  });
}

/**
 * Safely deletes a TripDay (cascading its Activities) and re-sequences remaining dayNumbers sequentially.
 */
export async function deleteDayForUser(
  dayId: string,
  authenticatedUserId: string
) {
  return await prisma.$transaction(async (tx) => {
    const existingDay = await tx.tripDays.findUnique({
      where: { id: dayId },
      include: {
        trip: {
          select: {
            id: true,
            userId: true,
          },
        },
      },
    });

    if (!existingDay) {
      throw new DayServiceError("Trip day not found", "DAY_NOT_FOUND", 404);
    }

    verifyOwnership(existingDay.trip.userId, authenticatedUserId);

    await tx.tripDays.delete({
      where: { id: dayId },
    });

    const remainingDays = await tx.tripDays.findMany({
      where: { tripId: existingDay.tripId },
      orderBy: { dayNumber: "asc" },
      select: { id: true, dayNumber: true },
    });

    const needsResequence = remainingDays.some(
      (day, idx) => day.dayNumber !== idx + 1
    );

    if (needsResequence) {
      // Phase 1: Assign temporary unique negative dayNumbers to avoid unique constraint collisions
      for (let i = 0; i < remainingDays.length; i++) {
        await tx.tripDays.update({
          where: { id: remainingDays[i].id },
          data: { dayNumber: -(i + 1) },
        });
      }
      // Phase 2: Assign final sequential 1..N dayNumbers
      for (let i = 0; i < remainingDays.length; i++) {
        await tx.tripDays.update({
          where: { id: remainingDays[i].id },
          data: { dayNumber: i + 1 },
        });
      }
    }

    await tx.trips.update({
      where: { id: existingDay.tripId },
      data: { numberOfDays: remainingDays.length },
    });

    return {
      deleted: true,
      dayId,
      tripId: existingDay.tripId,
      remainingDaysCount: remainingDays.length,
    };
  });
}

/**
 * Reorders all TripDays belonging to a single trip safely inside a transaction
 * using a two-phase negative numbering strategy to respect @@unique([tripId, dayNumber]).
 */
export async function reorderTripDaysForUser(
  tripId: string,
  authenticatedUserId: string,
  orderedDayIds: string[]
) {
  return await prisma.$transaction(async (tx) => {
    const trip = await tx.trips.findUnique({
      where: { id: tripId },
      select: {
        id: true,
        userId: true,
        tripDays: {
          select: { id: true, dayNumber: true },
          orderBy: { dayNumber: "asc" },
        },
      },
    });

    if (!trip) {
      throw new DayServiceError("Trip not found", "TRIP_NOT_FOUND", 404);
    }

    verifyOwnership(trip.userId, authenticatedUserId);

    const tripDayIdSet = new Set(trip.tripDays.map((d) => d.id));
    if (
      orderedDayIds.length !== tripDayIdSet.size ||
      orderedDayIds.some((id) => !tripDayIdSet.has(id))
    ) {
      throw new DayServiceError(
        "orderedDayIds must contain every day ID belonging to this trip and cannot reference days from other trips",
        "INVALID_DAY_REORDER",
        422
      );
    }

    // Phase 1: Move all days to temporary negative numbers
    for (let i = 0; i < orderedDayIds.length; i++) {
      await tx.tripDays.update({
        where: { id: orderedDayIds[i] },
        data: { dayNumber: -(i + 1) },
      });
    }

    // Phase 2: Commit final sequential 1..N dayNumbers
    for (let i = 0; i < orderedDayIds.length; i++) {
      await tx.tripDays.update({
        where: { id: orderedDayIds[i] },
        data: { dayNumber: i + 1 },
      });
    }

    return await tx.tripDays.findMany({
      where: { tripId },
      orderBy: { dayNumber: "asc" },
      include: {
        activities: {
          orderBy: [{ startTime: "asc" }, { id: "asc" }],
        },
        _count: {
          select: {
            activities: true,
          },
        },
      },
    });
  });
}
