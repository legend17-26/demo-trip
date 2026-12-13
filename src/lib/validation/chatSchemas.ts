import { z } from "zod";

export const MAX_CHAT_MESSAGE_LENGTH = 1000;
export const MAX_CHAT_HISTORY_ITEM_LENGTH = 2000;
export const MAX_CHAT_HISTORY_MESSAGES = 12;

export const chatHistoryItemSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z
    .string()
    .trim()
    .min(1, "History message content cannot be empty")
    .max(
      MAX_CHAT_HISTORY_ITEM_LENGTH,
      `History message cannot exceed ${MAX_CHAT_HISTORY_ITEM_LENGTH} characters`
    ),
});

export const chatRequestSchema = z.object({
  message: z
    .string({ required_error: "Please enter a travel question." })
    .trim()
    .min(1, "Please enter a travel question.")
    .max(
      MAX_CHAT_MESSAGE_LENGTH,
      `Message must be ${MAX_CHAT_MESSAGE_LENGTH} characters or fewer.`
    ),
  history: z
    .array(chatHistoryItemSchema)
    .max(
      MAX_CHAT_HISTORY_MESSAGES,
      `Conversation history is limited to ${MAX_CHAT_HISTORY_MESSAGES} recent messages.`
    )
    .optional()
    .default([]),
  conversationId: z.string().uuid().optional().nullable(),
  destinationContext: z.string().trim().max(140).optional().nullable(),
});

export type ChatHistoryItem = z.infer<typeof chatHistoryItemSchema>;
export type ChatRequestInput = z.infer<typeof chatRequestSchema>;
