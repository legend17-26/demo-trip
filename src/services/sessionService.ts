import { prisma, withTransientDbRetry } from "@/lib/prisma";
import {
  generateSessionToken,
  hashSessionToken,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/auth";

export interface SessionValidationResult {
  session: {
    id: string;
    userId: string;
    expiresAt: Date;
  };
  user: {
    id: string;
    fullName: string;
    username: string;
    email: string;
    profile: {
      profileImage: string;
      preferredCurrency: string;
      travelPreference: string;
      preferredTravelStyle: string;
    } | null;
  };
}

/**
 * Creates a database-backed opaque session record.
 * Returns the raw token for client cookie issuance, and stores only the SHA-256 HMAC hash.
 */
export async function createSession(
  userId: string,
  userAgent?: string,
  ipAddress?: string
): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = generateSessionToken();
  const sessionTokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);

  await withTransientDbRetry(() =>
    prisma.sessions.create({
      data: {
        userId,
        sessionTokenHash,
        expiresAt,
        userAgent: userAgent ? userAgent.substring(0, 255) : null,
        ipAddress: ipAddress ? ipAddress.substring(0, 45) : null,
      },
    })
  );

  return { rawToken, expiresAt };
}

/**
 * Validates an incoming opaque session token against the database.
 * If expired, automatically purges the expired session.
 * If valid, updates lastActiveAt and returns user details.
 */
export async function validateSession(
  rawToken: string
): Promise<SessionValidationResult | null> {
  if (!rawToken || typeof rawToken !== "string" || rawToken.length < 32) {
    return null;
  }

  const sessionTokenHash = hashSessionToken(rawToken);

  const sessionRecord = await withTransientDbRetry(() =>
    prisma.sessions.findUnique({
      where: { sessionTokenHash },
      include: {
        user: {
          include: {
            profile: true,
          },
        },
      },
    })
  );

  if (!sessionRecord) {
    return null;
  }

  // Check expiration
  if (sessionRecord.expiresAt < new Date()) {
    // Purge expired session asynchronously
    prisma.sessions
      .delete({ where: { id: sessionRecord.id } })
      .catch((err) => console.warn("Failed to delete expired session:", err));
    return null;
  }

  // Sliding session activity update (once every 10 minutes to minimize write load)
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
  if (sessionRecord.lastActiveAt < tenMinutesAgo) {
    prisma.sessions
      .update({
        where: { id: sessionRecord.id },
        data: { lastActiveAt: new Date() },
      })
      .catch((err) => console.warn("Failed to touch session:", err));
  }

  return {
    session: {
      id: sessionRecord.id,
      userId: sessionRecord.userId,
      expiresAt: sessionRecord.expiresAt,
    },
    user: {
      id: sessionRecord.user.id,
      fullName: sessionRecord.user.fullName,
      username: sessionRecord.user.username,
      email: sessionRecord.user.email,
      profile: sessionRecord.user.profile
        ? {
            profileImage: sessionRecord.user.profile.profileImage,
            preferredCurrency: sessionRecord.user.profile.preferredCurrency,
            travelPreference: sessionRecord.user.profile.travelPreference,
            preferredTravelStyle: sessionRecord.user.profile.preferredTravelStyle,
          }
        : null,
    },
  };
}

/**
 * Revokes (destroys) a single active session upon logout.
 */
export async function revokeSession(rawToken: string): Promise<boolean> {
  if (!rawToken) return false;

  try {
    const sessionTokenHash = hashSessionToken(rawToken);
    await prisma.sessions.deleteMany({
      where: { sessionTokenHash },
    });
    return true;
  } catch (err) {
    console.error("Failed to revoke session:", err instanceof Error ? err.message : "Unknown error");
    return false;
  }
}

/**
 * Revokes all sessions belonging to a user (e.g., security reset / password change).
 */
export async function revokeAllUserSessions(userId: string): Promise<void> {
  await prisma.sessions.deleteMany({
    where: { userId },
  });
}
