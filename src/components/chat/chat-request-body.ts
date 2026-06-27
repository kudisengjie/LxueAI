import type { ChatMode } from "./types";

export interface ChatRequestBody {
  sessionId: string;
  providerModelId?: string;
  mode: ChatMode;
  attachmentIds: string[];
  useKnowledge: boolean;
  useWeb: boolean;
}

export function buildChatRequestBody(input: ChatRequestBody): ChatRequestBody {
  return {
    sessionId: input.sessionId,
    ...(input.providerModelId ? { providerModelId: input.providerModelId } : {}),
    mode: input.mode,
    attachmentIds: [...input.attachmentIds],
    useKnowledge: input.useKnowledge,
    useWeb: input.useWeb,
  };
}
