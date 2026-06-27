import { describe, expect, it } from "vitest";

import { buildChatRequestBody } from "./chat-request-body";

describe("buildChatRequestBody", () => {
  it("keeps the trusted chat controls for sends and retries", () => {
    expect(
      buildChatRequestBody({
        sessionId: "session-1",
        providerModelId: "provider-model-1",
        mode: "thinking",
        attachmentIds: ["attachment-1"],
        useKnowledge: false,
        useWeb: true,
      }),
    ).toEqual({
      sessionId: "session-1",
      providerModelId: "provider-model-1",
      mode: "thinking",
      attachmentIds: ["attachment-1"],
      useKnowledge: false,
      useWeb: true,
    });
  });
});
