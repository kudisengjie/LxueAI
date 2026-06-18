import { describe, expect, it } from "vitest";

import { createVisionClient } from "./client";

describe("Vision client", () => {
  it("parses structured visual evidence", async () => {
    const client = createVisionClient({
      apiKey: "test",
      baseURL: "https://vision.example.com/v1",
      model: "vision-model",
      fetch: async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    description: "A chart",
                    ocrText: "Revenue 2026",
                    objects: ["chart"],
                    uncertainties: [],
                  }),
                },
              },
            ],
          }),
        ),
    });

    await expect(
      client.analyze({
        mimeType: "image/png",
        base64: "AAAA",
      }),
    ).resolves.toMatchObject({
      description: "A chart",
      ocrText: "Revenue 2026",
    });
  });

  it("rejects empty responses", async () => {
    const client = createVisionClient({
      apiKey: "test",
      baseURL: "https://vision.example.com/v1",
      model: "vision-model",
      fetch: async () =>
        new Response(
          JSON.stringify({
            choices: [],
          }),
        ),
    });

    await expect(
      client.analyze({
        mimeType: "image/png",
        base64: "AAAA",
      }),
    ).rejects.toThrow("empty");
  });

  it("rejects malformed structured output", async () => {
    const client = createVisionClient({
      apiKey: "test",
      baseURL: "https://vision.example.com/v1",
      model: "vision-model",
      fetch: async () =>
        new Response(
          JSON.stringify({
            choices: [{ message: { content: "{\"description\":42}" } }],
          }),
        ),
    });

    await expect(
      client.analyze({
        mimeType: "image/png",
        base64: "AAAA",
      }),
    ).rejects.toThrow("invalid");
  });
});
