import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/auth";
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

/**
 * Registers a new user and automatically establishes their default profile record.
 */
export async function createUser(input: RegisterInput) {
  const normalizedEmail = input.email.toLowerCase().trim();
  const normalizedUsername = input.username.trim();

  // 1. Check for email collision
  const existingEmail = await prisma.users.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });

  if (existingEmail) {
    throw new UserServiceError(
      "An account with this email address already exists",
      "EMAIL_ALREADY_EXISTS",
      409
    );
  }

  // 2. Check for username collision (case-insensitive to match login lookup)
  const existingUsername = await prisma.users.findFirst({
    where: { username: { equals: normalizedUsername, mode: "insensitive" } },
    select: { id: true },
  });

  if (existingUsername) {
    throw new UserServiceError(
      "This username is already taken. Please choose another",
      "USERNAME_ALREADY_EXISTS",
      409
    );
  }

  // 3. Hash password using Argon2id
  const passwordHash = await hashPassword(input.password);

  try {
    // 4. Atomically create user and default profile in a single nested Prisma write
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
      },
    });

    return user;
  } catch (err: unknown) {
    // Gracefully map Prisma unique constraint violations (race condition safety)
    if (err && typeof err === "object" && "code" in err && err.code === "P2002") {
      const target = (err as { meta?: { target?: string[] } }).meta?.target || [];
      if (target.includes("email") || String(err).includes("email")) {
        throw new UserServiceError(
          "An account with this email address already exists",
          "EMAIL_ALREADY_EXISTS",
          409
        );
      }
      if (target.includes("username") || String(err).includes("username")) {
        throw new UserServiceError(
          "This username is already taken. Please choose another",
          "USERNAME_ALREADY_EXISTS",
          409
        );
      }
    }
    throw err;
  }
}

/**
 * Authenticates user credentials against the database.
 */
export async function authenticateUser(emailOrUsername: string, passwordPlain: string) {
  const trimmed = emailOrUsername.trim();
  const identifier = trimmed.toLowerCase();

  const user = await prisma.users.findFirst({
    where: {
      OR: [
        { email: identifier },
        { username: { equals: trimmed, mode: "insensitive" } },
      ],
    },
    include: {
      profile: true,
    },
  });

  if (!user) {
    throw new UserServiceError(
      "Invalid email/username or password",
      "INVALID_CREDENTIALS",
      401
    );
  }

  const isPasswordValid = await verifyPassword(passwordPlain, user.passwordHash);

  if (!isPasswordValid) {
    throw new UserServiceError(
      "Invalid email/username or password",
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
