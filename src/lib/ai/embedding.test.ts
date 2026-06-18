import { describe, expect, it, vi } from "vitest";
import { createEmbeddingClient } from "./embedding";

describe("createEmbeddingClient", () => {
  it("calls an OpenAI-compatible embedding endpoint and returns vectors", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ data: [{ embedding: [0.1, 0.2, 0.3] }] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    const client = createEmbeddingClient({
      apiKey: "secret",
      baseURL: "https://embedding.example.com/v1",
      model: "bge-m3",
      dimensions: 3,
      fetch: fetchMock,
    });

    const embeddings = await client.embedMany(["零雪AI"]);

    expect(embeddings).toEqual([[0.1, 0.2, 0.3]]);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://embedding.example.com/v1/embeddings",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ authorization: "Bearer secret" }),
      }),
    );
  });
});
