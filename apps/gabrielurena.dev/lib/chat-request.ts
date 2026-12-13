// Public request boundaries. Only these explicit server codes may influence
// visitor-facing recovery; arbitrary HTTP bodies remain private.
export const MAX_CONVERSATION_MESSAGES = 40;
export const MAX_CONVERSATION_CHARACTERS = 200_000;
export const conversationLimitCodes = ["conversation-message-limit", "conversation-size-limit"] as const;
export type ConversationLimitCode = typeof conversationLimitCodes[number];

export class ConversationLimitError extends Error {
  constructor(public readonly code: ConversationLimitCode) {
    super("This conversation has reached its length limit. Start a new conversation to keep exploring; rephrasing the question here will not reset the limit.");
    this.name = "ConversationLimitError";
  }
}

export function conversationLimitResponse(code: ConversationLimitCode) {
  return Response.json({ code, error: new ConversationLimitError(code).message }, {
    status: code === "conversation-size-limit" ? 413 : 400,
  });
}

export const portfolioChatFetch: typeof fetch = async (input, init) => {
  const response = await fetch(input, init);
  if (response.status === 400 || response.status === 413) {
    const body: unknown = await response.clone().json().catch(() => null);
    if (body && typeof body === "object" && "code" in body &&
        conversationLimitCodes.some(code => code === body.code)) {
      throw new ConversationLimitError(body.code as ConversationLimitCode);
    }
  }
  return response;
};
