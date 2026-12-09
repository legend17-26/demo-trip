import { prisma, withTransientDbRetry } from "@/lib/prisma";
import {
  assertSessionConfig,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  SESSION_MAX_AGE_SECONDS,
  verifyPassword,
} from "@/lib/auth";
import { RegisterInput } from "@/lib/validation/authSchemas";

export class UserServiceError extends Error {
  code: string;
  statusCode: number;

  constructor(message: string, code = "USER_ERROR", statusCode = 400) {
    super(message);
    this.name = "UserServiceError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

function mapUniqueConstraintError(err: unknown): UserServiceError | null {
  if (err && typeof err === "object" && "code" in err && err.code === "P2002") {
    const target = (err as { meta?: { target?: string[] | string } }).meta?.target;
    const targetStr = Array.isArray(target) ? target.join(",") : String(target || "");
    if (targetStr.toLowerCase().includes("email") || String(err).toLowerCase().includes("email")) {
      return new UserServiceError(
        "Email is already registered. Please sign in or use a different email.",
        "EMAIL_ALREADY_EXISTS",
        409
      );
    }
    if (targetStr.toLowerCase().includes("username") || String(err).toLowerCase().includes("username")) {
      return new UserServiceError(
        "Username is already taken. Please choose another.",
        "USERNAME_ALREADY_EXISTS",
        409
      );
    }
  }
  return null;
}

async function checkRegistrationUniqueness(normalizedEmail: string, normalizedUsername: string) {
  const existingEmail = await withTransientDbRetry(() =>
    prisma.users.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    })
  );

  if (existingEmail) {
    throw new UserServiceError(
      "Email is already registered. Please sign in or use a different email.",
      "EMAIL_ALREADY_EXISTS",
      409
    );
  }

  const existingUsername = await withTransientDbRetry(() =>
    prisma.users.findFirst({
      where: { username: { equals: normalizedUsername, mode: "insensitive" } },
      select: { id: true },
    })
  );

  if (existingUsername) {
    throw new UserServiceError(
      "Username is already taken. Please choose another.",
      "USERNAME_ALREADY_EXISTS",
      409
    );
  }
}

/**
 * Registers a new user and automatically establishes their default profile record.
 */
export async function createUser(input: RegisterInput) {
  const normalizedEmail = input.email.toLowerCase().trim();
  const normalizedUsername = input.username.trim();

  await checkRegistrationUniqueness(normalizedEmail, normalizedUsername);

  const passwordHash = await hashPassword(input.password);

  try {
    const user = await prisma.users.create({
      data: {
        fullName: input.name.trim(),
        username: normalizedUsername,
        email: normalizedEmail,
        passwordHash,
        profile: {
          create: {
            profileImage: "✈️",
            preferredCurrency: "USD",
            travelPreference: "moderate",
            preferredTravelStyle: "balanced",
          },
        },
      },
      select: {
        id: true,
        fullName: true,
        username: true,
        email: true,
        createdAt: true,
        profile: {
          select: {
            profileImage: true,
            preferredCurrency: true,
            travelPreference: true,
            preferredTravelStyle: true,
          },
        },
      },
    });

    return user;
  } catch (err: unknown) {
    const mapped = mapUniqueConstraintError(err);
    if (mapped) throw mapped;
    throw err;
  }
}

/**
 * Atomically registers a new user, creates their default profile, and issues
 * their initial database-backed session in a single Prisma nested write.
 * Prevents orphaned user records if session persistence fails.
 */
export async function createUserWithSession(
  input: RegisterInput,
  sessionMeta?: { userAgent?: string; ipAddress?: string }
) {
  assertSessionConfig();

  const normalizedEmail = input.email.toLowerCase().trim();
  const normalizedUsername = input.username.trim();

  await checkRegistrationUniqueness(normalizedEmail, normalizedUsername);

  const passwordHash = await hashPassword(input.password);
  const rawToken = generateSessionToken();
  const sessionTokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);

  try {
    const user = await prisma.users.create({
      data: {
        fullName: input.name.trim(),
        username: normalizedUsername,
        email: normalizedEmail,
        passwordHash,
        profile: {
          create: {
            profileImage: "✈️",
            preferredCurrency: "USD",
            travelPreference: "moderate",
            preferredTravelStyle: "balanced",
          },
        },
        sessions: {
          create: {
            sessionTokenHash,
            expiresAt,
            userAgent: sessionMeta?.userAgent
              ? sessionMeta.userAgent.substring(0, 255)
              : null,
            ipAddress: sessionMeta?.ipAddress
              ? sessionMeta.ipAddress.substring(0, 45)
              : null,
          },
        },
      },
      select: {
        id: true,
        fullName: true,
        username: true,
        email: true,
        createdAt: true,
        profile: {
          select: {
            profileImage: true,
            preferredCurrency: true,
            travelPreference: true,
            preferredTravelStyle: true,
          },
        },
      },
    });

    return {
      user,
      session: {
        rawToken,
        expiresAt,
      },
    };
  } catch (err: unknown) {
    const mapped = mapUniqueConstraintError(err);
    if (mapped) throw mapped;
    throw err;
  }
}

/**
 * Authenticates user credentials against the database.
 */
export async function authenticateUser(emailOrUsername: string, passwordPlain: string) {
  const trimmed = emailOrUsername.trim();
  const identifier = trimmed.toLowerCase();

  const user = await withTransientDbRetry(() =>
    prisma.users.findFirst({
      where: {
        OR: [
          { email: identifier },
          { username: { equals: trimmed, mode: "insensitive" } },
        ],
      },
      include: {
        profile: true,
      },
    })
  );

  if (!user) {
    throw new UserServiceError(
      "Invalid email, username, or password",
      "INVALID_CREDENTIALS",
      401
    );
  }

  const isPasswordValid = await verifyPassword(passwordPlain, user.passwordHash);

  if (!isPasswordValid) {
    throw new UserServiceError(
      "Invalid email, username, or password",
      "INVALID_CREDENTIALS",
      401
    );
  }

  return {
    id: user.id,
    fullName: user.fullName,
    username: user.username,
    email: user.email,
    profile: user.profile,
  };
}

/**
 * Retrieves a user by their unique primary key ID (omitting password hash).
 */
export async function getUserById(userId: string) {
  return await prisma.users.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fullName: true,
      username: true,
      email: true,
      createdAt: true,
      updatedAt: true,
      profile: true,
    },
  });
}
