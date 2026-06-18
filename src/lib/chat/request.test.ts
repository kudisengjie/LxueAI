import { describe, expect, it } from "vitest";

import { chatRequestSchema } from "./request";

const validMessage = {
  id: "m1",
  role: "user",
  parts: [{ type: "text", text: "hello" }],
};

describe("chatRequestSchema", () => {
  it("accepts product modes and attachment ids", () => {
    const result = chatRequestSchema.parse({
      messages: [validMessage],
      sessionId: "00000000-0000-4000-8000-000000000001",
      mode: "thinking",
      attachmentIds: ["00000000-0000-4000-8000-000000000002"],
      useKnowledge: true,
      useWeb: true,
    });

    expect(result.mode).toBe("thinking");
  });

  it("applies safe defaults", () => {
    const result = chatRequestSchema.parse({
      messages: [validMessage],
      sessionId: "00000000-0000-4000-8000-000000000001",
    });

    expect(result).toMatchObject({
      mode: "fast",
      attachmentIds: [],
      useKnowledge: true,
      useWeb: false,
    });
  });

  it("rejects client supplied model names", () => {
    expect(() =>
      chatRequestSchema.parse({
        messages: [validMessage],
        sessionId: "00000000-0000-4000-8000-000000000001",
        mode: "fast",
        model: "arbitrary-model",
      }),
    ).toThrow();
  });
});
