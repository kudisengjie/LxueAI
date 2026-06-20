import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { createTavilySearchClient } from "./search";

describe("Tavily search", () => {
  it("normalizes, deduplicates, and scores sources", async () => {
    const client = createTavilySearchClient({
      apiKey: "test",
      baseURL: "https://api.tavily.com",
      fetch: async () =>
        new Response(
          JSON.stringify({
            results: [
              {
                title: "A",
                url: "https://example.com/a",
                content: "DeepSeek V4 release",
              },
              {
                title: "A duplicate",
                url: "https://example.com/a#x",
                content: "duplicate",
              },
            ],
          }),
        ),
    });

    const result = await client.search({
      query: "DeepSeek V4",
      maxResults: 5,
    });

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      title: "A",
      url: "https://example.com/a",
    });
    expect(result[0].score).toBeGreaterThan(0);
  });

  it("rejects failed Tavily responses", async () => {
    const client = createTavilySearchClient({
      apiKey: "test",
      fetch: async () =>
        new Response("rate limited", {
          status: 429,
          statusText: "Too Many Requests",
        }),
    });

    await expect(
      client.search({ query: "DeepSeek V4", maxResults: 5 }),
    ).rejects.toThrow("429");
  });
});
