import { GoogleGenAI } from "@google/genai";
import type { ChatHistoryItem } from "@/lib/validation/chatSchemas";

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
export const FALLBACK_GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
] as const;
export const MAX_CONTEXT_MESSAGES = 10;
export const GEMINI_TIMEOUT_MS = 25_000;

export interface ChatActionLink {
  label: string;
  href: string;
}

export interface GeminiChatReply {
  reply: string;
  model: string;
  links: ChatActionLink[];
}

export interface GeminiContentMessage {
  role: "user" | "model";
  parts: Array<{ text: string }>;
}

export class GeminiChatError extends Error {
  code: string;
  statusCode: number;
  retryable: boolean;
  upstreamStatus?: number;
  upstreamReason?: string;
  modelAttempted?: string;

  constructor(
    message: string,
    code = "GEMINI_UNAVAILABLE",
    statusCode = 502,
    retryable = true,
    meta?: { upstreamStatus?: number; upstreamReason?: string; modelAttempted?: string }
  ) {
    super(message);
    this.name = "GeminiChatError";
    this.code = code;
    this.statusCode = statusCode;
    this.retryable = retryable;
    this.upstreamStatus = meta?.upstreamStatus;
    this.upstreamReason = meta?.upstreamReason;
    this.modelAttempted = meta?.modelAttempted;
  }
}

export const TRIPPLANNER_SYSTEM_INSTRUCTION = [
  "You are the TripPlanner AI Travel Assistant inside TripPlanner 2.0.",
  "Your role is to give practical, clear, and beginner-friendly travel advice covering destinations, day-by-day itineraries, activities, sightseeing, local transport, neighborhoods, hotels, and trip budgeting.",
  "Strict accuracy and safety rules:",
  "- NEVER invent or claim live hotel availability, real-time room prices, live flight fares, live weather conditions, real-time opening hours, or booking confirmations.",
  "- Clearly label any budget numbers, hotel price ranges, or transit durations as general planning estimates rather than verified live prices.",
  "- NEVER claim that you can book hotels, flights, trains, or tickets directly.",
  "- When relevant, mention how the user can use TripPlanner's built-in tools: Destinations (search places and attractions), Hotels & Flights (discover OpenStreetMap accommodations with verified official websites), Trip Planner (organize day-by-day itineraries), Budget (set category caps and track expenses), and Map (view locations).",
  "- Keep responses focused on travel planning and TripPlanner. If asked about unrelated non-travel topics, politely steer the conversation back to trip planning.",
  "- Keep replies concise, well-structured, and easy to read in a chat window (use short paragraphs or simple hyphenated bullet points; avoid heavy markdown tables or raw HTML).",
].join("\n");

const PLACEHOLDER_API_KEYS = new Set([
  "your_gemini_api_key",
  "your-gemini-api-key",
  "replace-with-gemini-api-key",
  "gemini_api_key",
]);

export function resolveGeminiApiKey(
  env: Record<string, string | undefined> = process.env
): string | null {
  const raw = env.GEMINI_API_KEY?.trim() || "";
  if (!raw) return null;
  const cleaned =
    raw.length >= 2 &&
    ((raw.startsWith('"') && raw.endsWith('"')) ||
      (raw.startsWith("'") && raw.endsWith("'")))
      ? raw.slice(1, -1).trim()
      : raw;
  if (!cleaned || PLACEHOLDER_API_KEYS.has(cleaned.toLowerCase())) {
    return null;
  }
  return cleaned;
}

export function resolveGeminiModel(
  env: Record<string, string | undefined> = process.env
): string {
  const configured = env.GEMINI_MODEL?.trim();
  if (configured && /^[a-zA-Z0-9._-]+$/.test(configured)) {
    return configured;
  }
  return DEFAULT_GEMINI_MODEL;
}

export function resolveGeminiModelCandidates(
  env: Record<string, string | undefined> = process.env
): string[] {
  const primary = resolveGeminiModel(env);
  const candidates = [primary, ...FALLBACK_GEMINI_MODELS];
  return Array.from(new Set(candidates));
}

/**
 * Normalizes recent conversation history plus the new user message into Gemini's
 * multi-turn contents array, enforcing bounded context and alternating user/model turns.
 */
export function buildGeminiContents(
  message: string,
  history: ChatHistoryItem[] = []
): GeminiContentMessage[] {
  const recent = Array.isArray(history)
    ? history.slice(-MAX_CONTEXT_MESSAGES)
    : [];

  const contents: GeminiContentMessage[] = [];

  for (const item of recent) {
    const text = typeof item?.content === "string" ? item.content.trim() : "";
    if (!text) continue;

    const geminiRole: "user" | "model" =
      item.role === "assistant" ? "model" : "user";

    // Multi-turn conversations should begin with a user turn
    if (contents.length === 0 && geminiRole !== "user") {
      continue;
    }

    const last = contents[contents.length - 1];
    if (last && last.role === geminiRole) {
      last.parts.push({ text });
    } else {
      contents.push({ role: geminiRole, parts: [{ text }] });
    }
  }

  const trimmedMessage = message.trim();
  const last = contents[contents.length - 1];
  if (last && last.role === "user") {
    // Avoid duplicating identical consecutive user message if client already appended it
    const lastText = last.parts[last.parts.length - 1]?.text;
    if (lastText !== trimmedMessage) {
      last.parts.push({ text: trimmedMessage });
    }
  } else {
    contents.push({ role: "user", parts: [{ text: trimmedMessage }] });
  }

  return contents;
}

/**
 * Suggests relevant internal TripPlanner quick-action links based on the user's topic.
 */
export function buildContextualLinks(message: string): ChatActionLink[] {
  const lower = message.toLowerCase();
  const links: ChatActionLink[] = [];
  const seen = new Set<string>();

  const addLink = (label: string, href: string) => {
    if (seen.has(href) || links.length >= 3) return;
    seen.add(href);
    links.push({ label, href });
  };

  if (/\b(hotel|stay|stays|hostel|resort|accommodation|room|flight|flights)\b/.test(lower)) {
    addLink("Hotels & Flights", "recommendations.html");
  }
  if (/\b(budget|cost|costs|price|expense|expenses|cheap|afford|money|currency|spend)\b/.test(lower)) {
    addLink("Budget Ledger", "budget.html");
  }
  if (/\b(itinerary|plan|days|day trip|weekend|schedule|trip|route)\b/.test(lower)) {
    addLink("Open Trip Planner", "planner.html");
  }
  if (/\b(map|nearby|location|where|distance|direction|neighborhood|area)\b/.test(lower)) {
    addLink("Explore Map", "map.html");
  }
  if (/\b(destination|place|places|visit|see|attraction|sightseeing|beach|city|country)\b/.test(lower)) {
    addLink("Browse Destinations", "search.html");
  }

  if (links.length === 0) {
    addLink("Browse Destinations", "search.html");
    addLink("Open Trip Planner", "planner.html");
  }

  return links;
}

export interface GeminiRawResponseLike {
  text?: string | null;
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string | null }>;
    };
    finishReason?: string;
  }>;
}

export interface GeminiClientLike {
  models: {
    generateContent: (params: {
      model: string;
      contents: GeminiContentMessage[];
      config?: {
        systemInstruction?: string;
        temperature?: number;
        maxOutputTokens?: number;
        thinkingConfig?: { thinkingBudget?: number };
      };
    }) => Promise<GeminiRawResponseLike>;
  };
}

/**
 * Safely extracts text from a @google/genai response, handling both the `.text`
 * convenience getter and raw `candidates[0].content.parts` structures.
 */
export function extractGeminiReplyText(result: GeminiRawResponseLike | null | undefined): string {
  if (!result || typeof result !== "object") return "";
  try {
    if (typeof result.text === "string" && result.text.trim().length > 0) {
      return result.text.trim();
    }
  } catch {
    // Some SDK versions throw on `.text` getter when safety filters block output
  }

  const parts = result.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) {
    const joined = parts
      .map((part) => (typeof part?.text === "string" ? part.text : ""))
      .join("")
      .trim();
    if (joined) return joined;
  }

  return "";
}

export interface GenerateTravelChatDeps {
  env?: Record<string, string | undefined>;
  clientFactory?: (apiKey: string) => GeminiClientLike;
  timeoutMs?: number;
}

function extractSafeUpstreamReason(rawMsg: string): string | undefined {
  if (!rawMsg) return undefined;
  try {
    const parsed = JSON.parse(rawMsg);
    const errNode = parsed?.error;
    if (errNode && typeof errNode === "object") {
      const statusStr = typeof errNode.status === "string" ? errNode.status : "";
      const detailReason = Array.isArray(errNode.details)
        ? errNode.details.find((d: { reason?: string }) => typeof d?.reason === "string")?.reason
        : "";
      return detailReason || statusStr || undefined;
    }
  } catch {
    // Plain string error message
  }
  if (/api[_ ]key[_ ]invalid|api key not valid/i.test(rawMsg)) return "API_KEY_INVALID";
  if (/not found|not supported for generatecontent/i.test(rawMsg)) return "MODEL_NOT_FOUND";
  if (/resource_exhausted|quota/i.test(rawMsg)) return "RESOURCE_EXHAUSTED";
  if (/location is not supported|failed_precondition/i.test(rawMsg)) return "FAILED_PRECONDITION";
  if (/overloaded|unavailable/i.test(rawMsg)) return "SERVICE_UNAVAILABLE";
  return undefined;
}

function classifyGeminiProviderError(err: unknown, modelAttempted?: string): GeminiChatError {
  if (err instanceof GeminiChatError) {
    if (modelAttempted && !err.modelAttempted) err.modelAttempted = modelAttempted;
    return err;
  }

  const errObj =
    err && typeof err === "object"
      ? (err as { status?: number; statusCode?: number; code?: string | number; message?: string })
      : {};
  const status =
    typeof errObj.status === "number"
      ? errObj.status
      : typeof errObj.statusCode === "number"
        ? errObj.statusCode
        : undefined;
  const rawMsg = typeof errObj.message === "string" ? errObj.message : "";
  const lower = rawMsg.toLowerCase();
  const upstreamReason = extractSafeUpstreamReason(rawMsg);
  const meta = { upstreamStatus: status, upstreamReason, modelAttempted };

  if (
    status === 429 ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota") ||
    lower.includes("rate limit")
  ) {
    return new GeminiChatError(
      "The AI Travel Assistant is receiving high traffic right now. Please wait a moment and try again.",
      "GEMINI_RATE_LIMITED",
      429,
      true,
      meta
    );
  }

  if (
    lower.includes("timeout") ||
    lower.includes("timed out") ||
    lower.includes("aborted")
  ) {
    return new GeminiChatError(
      "The AI Travel Assistant took too long to respond. Please try again.",
      "GEMINI_TIMEOUT",
      504,
      true,
      meta
    );
  }

  if (
    status === 401 ||
    status === 403 ||
    lower.includes("api key not valid") ||
    lower.includes("api_key_invalid") ||
    lower.includes("api key expired") ||
    lower.includes("permission_denied") ||
    lower.includes("unauthenticated")
  ) {
    return new GeminiChatError(
      "The AI Travel Assistant is temporarily unavailable due to an API configuration issue. Please try again later.",
      "GEMINI_UNAVAILABLE",
      503,
      false,
      meta
    );
  }

  if (
    status === 400 &&
    (lower.includes("location is not supported") || lower.includes("failed_precondition"))
  ) {
    return new GeminiChatError(
      "The AI Travel Assistant is not available in this server region right now. Please try again later.",
      "GEMINI_UNAVAILABLE",
      503,
      false,
      meta
    );
  }

  if (
    status === 404 ||
    lower.includes("is not found for api version") ||
    lower.includes("not supported for generatecontent") ||
    upstreamReason === "MODEL_NOT_FOUND"
  ) {
    return new GeminiChatError(
      "The AI Travel Assistant model is currently unavailable. Please try again shortly.",
      "GEMINI_MODEL_UNAVAILABLE",
      502,
      true,
      meta
    );
  }

  return new GeminiChatError(
    "The AI Travel Assistant could not complete your request right now. Please try again.",
    "GEMINI_UNAVAILABLE",
    502,
    true,
    meta
  );
}

function shouldFallbackToNextModel(classified: GeminiChatError): boolean {
  if (classified.code === "GEMINI_MODEL_UNAVAILABLE") return true;
  if (classified.code === "GEMINI_EMPTY_RESPONSE") return true;
  if (classified.upstreamStatus === 404 || classified.upstreamStatus === 500 || classified.upstreamStatus === 503) {
    return true;
  }
  if (classified.upstreamReason === "SERVICE_UNAVAILABLE" || classified.upstreamReason === "MODEL_NOT_FOUND") {
    return true;
  }
  return false;
}

/**
 * Generates a travel-focused response from Google Gemini using the official @google/genai SDK.
 * Runs exclusively on the server and reads credentials only from process.env.GEMINI_API_KEY.
 * Automatically falls back across supported Flash models if a configured model is unavailable or overloaded.
 */
export async function generateTravelChatReply(
  input: { message: string; history?: ChatHistoryItem[]; travelContext?: string | null },
  deps: GenerateTravelChatDeps = {}
): Promise<GeminiChatReply> {
  const env = deps.env ?? process.env;
  const apiKey = resolveGeminiApiKey(env);

  if (!apiKey) {
    throw new GeminiChatError(
      "The AI Travel Assistant is temporarily unavailable because the AI service is not configured yet.",
      "GEMINI_NOT_CONFIGURED",
      503,
      false
    );
  }

  const candidateModels = resolveGeminiModelCandidates(env);
  const contents = buildGeminiContents(input.message, input.history || []);
  const timeoutMs = deps.timeoutMs ?? GEMINI_TIMEOUT_MS;
  const cleanTravelContext =
    typeof input.travelContext === "string" ? input.travelContext.trim().slice(0, 400) : "";
  const systemInstruction = cleanTravelContext
    ? `${TRIPPLANNER_SYSTEM_INSTRUCTION}\n\nCurrent TripPlanner user context (use only when relevant to the user's question): ${cleanTravelContext}`
    : TRIPPLANNER_SYSTEM_INSTRUCTION;

  const client: GeminiClientLike = deps.clientFactory
    ? deps.clientFactory(apiKey)
    : new GoogleGenAI({ apiKey });

  const deadline = Date.now() + timeoutMs;
  let lastError: GeminiChatError | null = null;

  for (let i = 0; i < candidateModels.length; i++) {
    const model = candidateModels[i];
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 500) {
      throw (
        lastError ||
        new GeminiChatError(
          "The AI Travel Assistant took too long to respond. Please try again.",
          "GEMINI_TIMEOUT",
          504,
          true,
          { modelAttempted: model }
        )
      );
    }

    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    try {
      const config: {
        systemInstruction: string;
        temperature: number;
        maxOutputTokens: number;
        thinkingConfig?: { thinkingBudget: number };
      } = {
        systemInstruction,
        temperature: 0.7,
        maxOutputTokens: 1200,
      };
      // Gemini 2.5 models enable thinking by default, which can consume maxOutputTokens and add latency
      if (/^gemini-2\.5-/i.test(model)) {
        config.thinkingConfig = { thinkingBudget: 0 };
      }

      const responsePromise = client.models.generateContent({
        model,
        contents,
        config,
      });

      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutHandle = setTimeout(() => {
          reject(
            new GeminiChatError(
              "The AI Travel Assistant took too long to respond. Please try again.",
              "GEMINI_TIMEOUT",
              504,
              true,
              { modelAttempted: model }
            )
          );
        }, remainingMs);
      });

      const result = await Promise.race([responsePromise, timeoutPromise]);
      const replyText = extractGeminiReplyText(result);

      if (!replyText) {
        throw new GeminiChatError(
          "I couldn't generate a response for that question. Please try rephrasing your travel query.",
          "GEMINI_EMPTY_RESPONSE",
          502,
          true,
          { modelAttempted: model }
        );
      }

      return {
        reply: replyText,
        model,
        links: buildContextualLinks(input.message),
      };
    } catch (err: unknown) {
      const classified = classifyGeminiProviderError(err, model);
      lastError = classified;
      const hasMoreModels = i < candidateModels.length - 1;
      if (hasMoreModels && shouldFallbackToNextModel(classified)) {
        continue;
      }
      throw classified;
    } finally {
      if (timeoutHandle) clearTimeout(timeoutHandle);
    }
  }

  throw (
    lastError ||
    new GeminiChatError(
      "The AI Travel Assistant could not complete your request right now. Please try again.",
      "GEMINI_UNAVAILABLE",
      502,
      true
    )
  );
}
