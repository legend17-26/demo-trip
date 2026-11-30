import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { verifyOwnership } from "@/lib/services/profileService";
import {
  CreateActivityInput,
  UpdateActivityInput,
} from "@/lib/validation/activitySchemas";

export class ActivityServiceError extends Error {
  code: string;
  statusCode: number;

  constructor(message: string, code = "ACTIVITY_ERROR", statusCode = 400) {
    super(message);
    this.name = "ActivityServiceError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

/**
 * Lists all activities for a TripDay in chronological scheduled order (startTime ASC, id ASC)
 * after verifying parent trip ownership.
 */
export async function listDayActivitiesForUser(
  dayId: string,
  authenticatedUserId: string
) {
  const day = await prisma.tripDays.findUnique({
    where: { id: dayId },
    select: {
      id: true,
      trip: {
        select: {
          id: true,
          userId: true,
        },
      },
    },
  });

  if (!day) {
    throw new ActivityServiceError("Trip day not found", "DAY_NOT_FOUND", 404);
  }

  verifyOwnership(day.trip.userId, authenticatedUserId);

  return await prisma.activities.findMany({
    where: { tripDayId: dayId },
    orderBy: [{ startTime: "asc" }, { id: "asc" }],
  });
}

/**
 * Creates a new activity under a specific TripDay after verifying day and parent trip ownership.
 */
export async function createActivityForDay(
  dayId: string,
  authenticatedUserId: string,
  input: CreateActivityInput
) {
  return await prisma.$transaction(async (tx) => {
    const day = await tx.tripDays.findUnique({
      where: { id: dayId },
      select: {
        id: true,
        trip: {
          select: {
            id: true,
            userId: true,
            currency: true,
          },
        },
      },
    });

    if (!day) {
      throw new ActivityServiceError("Trip day not found", "DAY_NOT_FOUND", 404);
    }

    verifyOwnership(day.trip.userId, authenticatedUserId);

    return await tx.activities.create({
      data: {
        tripDayId: dayId,
        activityName: input.activityName,
        description: input.description ?? null,
        location: input.location ?? null,
        estimatedCost: input.estimatedCost,
        currency: input.currency ?? day.trip.currency,
        startTime: input.startTime ?? null,
        endTime: input.endTime ?? null,
        category: input.category,
      },
    });
  });
}

/**
 * Retrieves an individual activity after verifying ownership through Activity -> TripDay -> Trip -> User.
 */
export async function getActivityByIdForUser(
  activityId: string,
  authenticatedUserId: string
) {
  const activity = await prisma.activities.findUnique({
    where: { id: activityId },
    include: {
      tripDay: {
        select: {
          id: true,
          tripId: true,
          dayNumber: true,
          title: true,
          trip: {
            select: {
              id: true,
              userId: true,
            },
          },
        },
      },
    },
  });

  if (!activity) {
    throw new ActivityServiceError(
      "Activity not found",
      "ACTIVITY_NOT_FOUND",
      404
    );
  }

  verifyOwnership(activity.tripDay.trip.userId, authenticatedUserId);

  const { tripDay, ...activityFields } = activity;
  return {
    ...activityFields,
    tripDay: {
      id: tripDay.id,
      tripId: tripDay.tripId,
      dayNumber: tripDay.dayNumber,
      title: tripDay.title,
    },
  };
}

/**
 * Updates editable fields of an existing activity after verifying ownership.
 * Prevents modification of protected fields (id, tripDayId).
 */
export async function updateActivityForUser(
  activityId: string,
  authenticatedUserId: string,
  input: UpdateActivityInput
) {
  return await prisma.$transaction(async (tx) => {
    const existing = await tx.activities.findUnique({
      where: { id: activityId },
      include: {
        tripDay: {
          select: {
            id: true,
            trip: {
              select: {
                id: true,
                userId: true,
              },
            },
          },
        },
      },
    });

    if (!existing) {
      throw new ActivityServiceError(
        "Activity not found",
        "ACTIVITY_NOT_FOUND",
        404
      );
    }

    verifyOwnership(existing.tripDay.trip.userId, authenticatedUserId);

    const effectiveStartTime =
      input.startTime !== undefined ? input.startTime : existing.startTime;
    const effectiveEndTime =
      input.endTime !== undefined ? input.endTime : existing.endTime;

    if (
      effectiveStartTime &&
      effectiveEndTime &&
      effectiveEndTime < effectiveStartTime
    ) {
      throw new ActivityServiceError(
        "End time cannot be earlier than start time",
        "INVALID_TIME_RANGE",
        422
      );
    }

    const updateData: Prisma.ActivitiesUpdateInput = {};
    if (input.activityName !== undefined)
      updateData.activityName = input.activityName;
    if (input.description !== undefined)
      updateData.description = input.description;
    if (input.location !== undefined) updateData.location = input.location;
    if (input.estimatedCost !== undefined)
      updateData.estimatedCost = input.estimatedCost;
    if (input.currency !== undefined) updateData.currency = input.currency;
    if (input.startTime !== undefined) updateData.startTime = input.startTime;
    if (input.endTime !== undefined) updateData.endTime = input.endTime;
    if (input.category !== undefined) updateData.category = input.category;

    return await tx.activities.update({
      where: { id: activityId },
      data: updateData,
    });
  });
}

/**
 * Safely deletes an activity after verifying ownership through parent TripDay and Trip.
 */
export async function deleteActivityForUser(
  activityId: string,
  authenticatedUserId: string
) {
  return await prisma.$transaction(async (tx) => {
    const existing = await tx.activities.findUnique({
      where: { id: activityId },
      select: {
        id: true,
        tripDayId: true,
        tripDay: {
          select: {
            trip: {
              select: {
                userId: true,
              },
            },
          },
        },
      },
    });

    if (!existing) {
      throw new ActivityServiceError(
        "Activity not found",
        "ACTIVITY_NOT_FOUND",
        404
      );
    }

    verifyOwnership(existing.tripDay.trip.userId, authenticatedUserId);

    await tx.activities.delete({
      where: { id: activityId },
    });

    return {
      deleted: true,
      activityId: existing.id,
      tripDayId: existing.tripDayId,
    };
  });
}
