export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const unavailableMessage =
  "Vicente's AI is temporarily unavailable. Please try again in a moment.";

export async function sendChatMessage(
  messages: ChatMessage[],
  signal?: AbortSignal
): Promise<string> {
  let res: Response;
  try {
    res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages }),
      signal,
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new Error(
      "Could not connect to Vicente's AI. Please check your connection and try again."
    );
  }

  if (!res.ok) {
    if (res.status === 429) {
      throw new Error("Vicente's AI is busy right now. Please try again in a moment.");
    }
    if (res.status === 408 || res.status === 504) {
      throw new Error("The reply took too long. Please try again.");
    }
    throw new Error(unavailableMessage);
  }

  const data: unknown = await res.json().catch((error: unknown) => {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new Error(unavailableMessage);
  });

  if (
    typeof data !== "object" ||
    data === null ||
    !("reply" in data) ||
    typeof data.reply !== "string" ||
    !data.reply.trim()
  ) {
    throw new Error(unavailableMessage);
  }

  return data.reply.trim();
}
