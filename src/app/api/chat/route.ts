import { NextRequest } from "next/server";
import { ZodError } from "zod";
import { parseJsonBody } from "@/lib/authGuard";
import { checkRateLimit } from "@/lib/rateLimit";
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

const CHAT_RATE_LIMIT = {
  namespace: "ai-chat",
  maxRequests: 20,
  windowMs: 60_000,
  message: "Too many chat requests. Please wait a moment and try again.",
};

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

    const result = await generateTravelChatReply({
      message: validated.message,
      history: validated.history,
    });

    return jsonSuccess(
      {
        reply: result.reply,
        model: result.model,
        links: result.links,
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
        })
      );
      return jsonError(
        err.message,
        err.code,
        err.statusCode,
        { retryable: err.retryable },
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
