import { prisma } from "@/lib/prisma";

export class SavedPlaceError extends Error {
  code: string;
  statusCode: number;

  constructor(message: string, code = "SAVED_PLACE_ERROR", statusCode = 400) {
    super(message);
    this.name = "SavedPlaceError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export async function listUserSavedPlaces(userId: string) {
  return await prisma.savedPlaces.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
}

export async function createUserSavedPlace(
  userId: string,
  input: {
    placeName: string;
    location: string;
    country: string;
    latitude: number;
    longitude: number;
    category: string;
  }
) {
  // Avoid exact duplicate coordinates/name for the same user
  const existing = await prisma.savedPlaces.findFirst({
    where: {
      userId,
      placeName: input.placeName,
      country: input.country,
    },
  });
  if (existing) {
    return existing;
  }

  return await prisma.savedPlaces.create({
    data: {
      userId,
      placeName: input.placeName,
      location: input.location,
      country: input.country,
      latitude: input.latitude,
      longitude: input.longitude,
      category: input.category,
    },
  });
}

export async function deleteUserSavedPlace(userId: string, placeId: string) {
  const existing = await prisma.savedPlaces.findUnique({
    where: { id: placeId },
    select: { id: true, userId: true },
  });

  if (!existing) {
    throw new SavedPlaceError("Saved place not found", "NOT_FOUND", 404);
  }
  if (existing.userId !== userId) {
    throw new SavedPlaceError(
      "You do not have permission to delete this saved place",
      "FORBIDDEN",
      403
    );
  }

  await prisma.savedPlaces.delete({ where: { id: placeId } });
  return { id: placeId };
}
