import { prisma } from "@/lib/prisma";
import { ProfileUpdateInput } from "@/lib/validation/authSchemas";
import { UserServiceError } from "./userService";

export class AuthorizationError extends Error {
  statusCode = 403;
  code = "FORBIDDEN";
  constructor(message = "You do not have permission to access or modify this resource") {
    super(message);
    this.name = "AuthorizationError";
  }
}

/**
 * Enforces strict ownership verification to prevent cross-tenant data leakage.
 * Ensures User A cannot read or mutate User B's records.
 */
export function verifyOwnership(resourceOwnerId: string, authenticatedUserId: string) {
  if (resourceOwnerId !== authenticatedUserId) {
    throw new AuthorizationError(
      "Ownership verification failed: You cannot access or modify another user's private data."
    );
  }
}

/**
 * Fetches user profile alongside computed travel statistics.
 */
export async function getUserProfileWithStats(userId: string) {
  const user = await prisma.users.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fullName: true,
      username: true,
      email: true,
      createdAt: true,
      updatedAt: true,
      profile: true,
      _count: {
        select: {
          trips: true,
          expenses: true,
          savedPlaces: true,
        },
      },
    },
  });

  if (!user) {
    throw new UserServiceError("User not found", "USER_NOT_FOUND", 404);
  }

  // Calculate accumulated budget tracked across all user trips
  const tripTotals = await prisma.trips.aggregate({
    where: { userId },
    _sum: {
      estimatedBudget: true,
    },
  });

  // Calculate distinct countries visited from completed/active trips
  const uniqueCountries = await prisma.trips.findMany({
    where: { userId },
    select: { country: true },
    distinct: ["country"],
  });

  return {
    user: {
      id: user.id,
      fullName: user.fullName,
      username: user.username,
      email: user.email,
      createdAt: user.createdAt,
    },
    profile: user.profile,
    stats: {
      savedTripsCount: user._count.trips,
      totalBudgetTracked: tripTotals._sum.estimatedBudget || 0,
      countriesVisitedCount: uniqueCountries.length,
      savedPlacesCount: user._count.savedPlaces,
      expensesLoggedCount: user._count.expenses,
    },
  };
}

/**
 * Updates a user's name, username, and travel preferences with ownership verification.
 */
export async function updateUserProfile(
  authenticatedUserId: string,
  targetUserId: string,
  input: ProfileUpdateInput
) {
  // 1. Strict Server-Side User Isolation Verification
  verifyOwnership(targetUserId, authenticatedUserId);

  // 2. Validate username collision (case-insensitive) if changing username
  if (input.username) {
    const normalizedUsername = input.username.trim();
    const existing = await prisma.users.findFirst({
      where: {
        username: { equals: normalizedUsername, mode: "insensitive" },
        id: { not: targetUserId },
      },
    });

    if (existing) {
      throw new UserServiceError(
        "Username is already taken by another account",
        "USERNAME_TAKEN",
        409
      );
    }
  }

  // 3. Update User and Profile in transaction
  return await prisma.$transaction(async (tx) => {
    // Update Users table if name or username was provided
    const userUpdates: { fullName?: string; username?: string } = {};
    if (input.fullName) userUpdates.fullName = input.fullName.trim();
    if (input.username) userUpdates.username = input.username.trim();

    let updatedUser = null;
    if (Object.keys(userUpdates).length > 0) {
      updatedUser = await tx.users.update({
        where: { id: targetUserId },
        data: userUpdates,
        select: {
          id: true,
          fullName: true,
          username: true,
          email: true,
        },
      });
    } else {
      updatedUser = await tx.users.findUnique({
        where: { id: targetUserId },
        select: { id: true, fullName: true, username: true, email: true },
      });
    }

    // Update UserProfile table
    const profileUpdates: {
      profileImage?: string;
      preferredCurrency?: string;
      travelPreference?: string;
      preferredTravelStyle?: string;
    } = {};

    if (input.profileImage !== undefined) profileUpdates.profileImage = input.profileImage;
    if (input.preferredCurrency !== undefined) profileUpdates.preferredCurrency = input.preferredCurrency;
    if (input.travelPreference !== undefined) profileUpdates.travelPreference = input.travelPreference;
    if (input.preferredTravelStyle !== undefined) profileUpdates.preferredTravelStyle = input.preferredTravelStyle;

    const updatedProfile = await tx.userProfile.upsert({
      where: { userId: targetUserId },
      create: {
        userId: targetUserId,
        ...profileUpdates,
      },
      update: profileUpdates,
    });

    return {
      user: updatedUser,
      profile: updatedProfile,
    };
  });
}
