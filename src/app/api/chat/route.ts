import { NextRequest } from "next/server";
import { ZodError } from "zod";
import { extractSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { parseJsonBody } from "@/lib/authGuard";
import { checkRateLimit } from "@/lib/rateLimit";
import { prisma } from "@/lib/prisma";
import { validateSession } from "@/lib/services/sessionService";
import {
  getOrCreateRequestId,
  jsonError,
  jsonSuccess,
} from "@/lib/apiResponse";
import { chatRequestSchema } from "@/lib/validation/chatSchemas";
import {
  GeminiChatError,
  generateTravelChatReply,
} from "@/lib/ai/geminiChat";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

const CHAT_RATE_LIMIT = {
  namespace: "ai-chat",
  maxRequests: 20,
  windowMs: 60_000,
  message: "Too many chat requests. Please wait a moment and try again.",
};

interface OptionalChatAuthState {
  userId: string | null;
  sessionExpired: boolean;
}

async function resolveOptionalChatSession(req: NextRequest): Promise<OptionalChatAuthState> {
  const cookieHeader = req.headers.get("cookie");
  const token =
    req.cookies?.get?.(SESSION_COOKIE_NAME)?.value ||
    extractSessionToken(cookieHeader);

  if (!token) {
    return { userId: null, sessionExpired: false };
  }

  try {
    const validated = await validateSession(token);
    if (!validated) {
      return { userId: null, sessionExpired: true };
    }
    return { userId: validated.user.id, sessionExpired: false };
  } catch {
    // Do not block travel assistant responses if DB session verification is temporarily unavailable
    return { userId: null, sessionExpired: false };
  }
}

async function buildUserTravelContext(
  userId: string | null,
  destinationContext?: string | null
): Promise<string | null> {
  const parts: string[] = [];
  if (destinationContext && destinationContext.trim()) {
    parts.push(`Currently viewing destination: ${destinationContext.trim()}`);
  }
  if (userId) {
    try {
      const recentTrips = await prisma.trips.findMany({
        where: { userId },
        orderBy: { updatedAt: "desc" },
        take: 3,
        select: {
          destination: true,
          country: true,
          numberOfDays: true,
          currency: true,
        },
      });
      if (recentTrips.length > 0) {
        const tripSummary = recentTrips
          .map((t) => `${t.destination}${t.country ? `, ${t.country}` : ""} (${t.numberOfDays}d, ${t.currency})`)
          .join("; ");
        parts.push(`Saved trips: ${tripSummary}`);
      }
    } catch {
      // Best-effort context enrichment only
    }
  }
  return parts.length > 0 ? parts.join(" | ") : null;
}

async function persistAuthenticatedExchange(params: {
  userId: string;
  conversationId?: string | null;
  userMessage: string;
  assistantReply: string;
}): Promise<{ conversationId: string | null; persisted: boolean }> {
  try {
    let targetConversationId: string | null = null;
    if (params.conversationId) {
      const existing = await prisma.chatConversations.findFirst({
        where: { id: params.conversationId, userId: params.userId },
        select: { id: true },
      });
      if (existing) targetConversationId = existing.id;
    }

    if (!targetConversationId) {
      const latest = await prisma.chatConversations.findFirst({
        where: { userId: params.userId },
        orderBy: { updatedAt: "desc" },
        select: { id: true },
      });
      if (latest) {
        targetConversationId = latest.id;
      } else {
        const created = await prisma.chatConversations.create({
          data: {
            userId: params.userId,
            title: params.userMessage.slice(0, 80) || "Travel Planning Conversation",
          },
          select: { id: true },
        });
        targetConversationId = created.id;
      }
    }

    await prisma.$transaction([
      prisma.chatMessages.createMany({
        data: [
          {
            conversationId: targetConversationId,
            role: "user",
            content: params.userMessage,
          },
          {
            conversationId: targetConversationId,
            role: "assistant",
            content: params.assistantReply,
          },
        ],
      }),
      prisma.chatConversations.update({
        where: { id: targetConversationId },
        data: { updatedAt: new Date() },
      }),
    ]);

    return { conversationId: targetConversationId, persisted: true };
  } catch {
    return { conversationId: params.conversationId || null, persisted: false };
  }
}

export async function GET(req: NextRequest) {
  const requestId = getOrCreateRequestId(req);
  const headers = {
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "X-Request-Id": requestId,
  };

  const authState = await resolveOptionalChatSession(req);
  if (!authState.userId) {
    return jsonSuccess(
      {
        authenticated: false,
        sessionExpired: authState.sessionExpired,
        conversationId: null,
        messages: [],
      },
      200,
      headers
    );
  }

  try {
    const conversation = await prisma.chatConversations.findFirst({
      where: { userId: authState.userId },
      orderBy: { updatedAt: "desc" },
      include: {
        messages: {
          orderBy: { createdAt: "desc" },
          take: 20,
          select: { id: true, role: true, content: true, createdAt: true },
        },
      },
    });

    const orderedMessages = (conversation?.messages || [])
      .reverse()
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
        createdAt: m.createdAt.toISOString(),
      }));

    return jsonSuccess(
      {
        authenticated: true,
        sessionExpired: false,
        conversationId: conversation?.id || null,
        messages: orderedMessages,
      },
      200,
      headers
    );
  } catch {
    return jsonSuccess(
      {
        authenticated: true,
        sessionExpired: false,
        conversationId: null,
        messages: [],
      },
      200,
      headers
    );
  }
}

export async function POST(req: NextRequest) {
  const requestId = getOrCreateRequestId(req);

  const limited = checkRateLimit(req, CHAT_RATE_LIMIT);
  if (limited) {
    limited.headers.set("X-Request-Id", requestId);
    limited.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
    return limited;
  }

  try {
    const body = await parseJsonBody(req);
    const validated = chatRequestSchema.parse(body);

    const authState = await resolveOptionalChatSession(req);
    const travelContext = await buildUserTravelContext(
      authState.userId,
      validated.destinationContext
    );

    const result = await generateTravelChatReply({
      message: validated.message,
      history: validated.history,
      travelContext,
    });

    let conversationId: string | null = validated.conversationId || null;
    let persisted = false;
    if (authState.userId) {
      const saved = await persistAuthenticatedExchange({
        userId: authState.userId,
        conversationId,
        userMessage: validated.message,
        assistantReply: result.reply,
      });
      conversationId = saved.conversationId;
      persisted = saved.persisted;
    }

    return jsonSuccess(
      {
        reply: result.reply,
        model: result.model,
        links: result.links,
        conversationId,
        persisted,
        sessionExpired: authState.sessionExpired,
      },
      200,
      {
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "X-Request-Id": requestId,
      }
    );
  } catch (err: unknown) {
    if (err instanceof ZodError) {
      const details = err.errors.map((e) => ({
        path: e.path.join("."),
        message: e.message,
      }));
      return jsonError(
        details[0]?.message || "Please enter a valid travel question.",
        "VALIDATION_ERROR",
        422,
        details,
        {
          "Cache-Control": "no-store, no-cache, must-revalidate",
          "X-Request-Id": requestId,
        }
      );
    }

    if (
      err &&
      typeof err === "object" &&
      "code" in err &&
      (err as { code?: string }).code === "INVALID_JSON"
    ) {
      return jsonError(
        "Invalid JSON request body.",
        "INVALID_JSON",
        400,
        undefined,
        {
          "Cache-Control": "no-store, no-cache, must-revalidate",
          "X-Request-Id": requestId,
        }
      );
    }

    if (err instanceof GeminiChatError) {
      console.error(
        JSON.stringify({
          event: "chat_api_error",
          timestamp: new Date().toISOString(),
          requestId,
          route: "/api/chat",
          failureCategory: err.code,
          statusCode: err.statusCode,
          upstreamStatus: err.upstreamStatus ?? null,
          upstreamReason: err.upstreamReason ?? null,
          modelAttempted: err.modelAttempted ?? null,
        })
      );
      return jsonError(
        err.message,
        err.code,
        err.statusCode,
        {
          retryable: err.retryable,
          ...(err.upstreamReason ? { reason: err.upstreamReason } : {}),
        },
        {
          "Cache-Control": "no-store, no-cache, must-revalidate",
          "X-Request-Id": requestId,
        }
      );
    }

    console.error(
      JSON.stringify({
        event: "chat_api_error",
        timestamp: new Date().toISOString(),
        requestId,
        route: "/api/chat",
        failureCategory: "INTERNAL_ERROR",
        statusCode: 500,
      })
    );

    return jsonError(
      "The AI Travel Assistant is temporarily unavailable. Please try again shortly.",
      "CHAT_SERVICE_ERROR",
      500,
      { retryable: true },
      {
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "X-Request-Id": requestId,
      }
    );
  }
}
