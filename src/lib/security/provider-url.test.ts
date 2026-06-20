import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  fetchProviderJson,
  validateProviderBaseUrl,
} from "./provider-url";

const publicLookup = vi.fn().mockResolvedValue([
  { address: "203.0.113.10", family: 4 as const },
]);

describe("custom provider URL validation", () => {
  it("requires HTTPS and rejects URL credentials, queries, and fragments", async () => {
    await expect(
      validateProviderBaseUrl("http://api.example.com/v1", {
        lookup: publicLookup,
      }),
    ).rejects.toThrow("HTTPS");
    await expect(
      validateProviderBaseUrl("https://user:pass@api.example.com/v1", {
        lookup: publicLookup,
      }),
    ).rejects.toThrow("credentials");
    await expect(
      validateProviderBaseUrl("https://api.example.com/v1?key=value", {
        lookup: publicLookup,
      }),
    ).rejects.toThrow("query or fragment");
  });

  it.each([
    "127.0.0.1",
    "10.0.0.1",
    "169.254.1.1",
    "192.168.1.1",
    "::1",
    "fc00::1",
    "fe80::1",
    "::ffff:127.0.0.1",
    "::7f00:1",
    "64:ff9b::7f00:1",
    "2001::1",
    "2002:7f00:1::",
  ])("rejects a non-public address %s", async (address) => {
    await expect(
      validateProviderBaseUrl("https://api.example.com/v1", {
        lookup: vi.fn().mockResolvedValue([
          { address, family: address.includes(":") ? 6 : 4 },
        ]),
      }),
    ).rejects.toThrow("public");
  });

  it("requires every DNS answer to be public", async () => {
    await expect(
      validateProviderBaseUrl("https://api.example.com/v1", {
        lookup: vi.fn().mockResolvedValue([
          { address: "8.8.8.8", family: 4 },
          { address: "127.0.0.1", family: 4 },
        ]),
      }),
    ).rejects.toThrow("public");
  });

  it("accepts and normalizes a public HTTPS endpoint", async () => {
    await expect(
      validateProviderBaseUrl("https://API.Example.com/v1///", {
        lookup: publicLookup,
        allowDocumentationRangeForTest: true,
      }),
    ).resolves.toBe("https://api.example.com/v1");
  });
});

describe("fetchProviderJson", () => {
  it("uses manual redirects and parses a bounded JSON response", async () => {
    const fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    await expect(
      fetchProviderJson(
        "https://api.example.com/v1/models",
        { headers: { Authorization: "Bearer secret" } },
        {
          fetch,
          lookup: publicLookup,
          allowDocumentationRangeForTest: true,
        },
      ),
    ).resolves.toEqual({ ok: true });
    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/v1/models",
      expect.objectContaining({ redirect: "manual" }),
    );
  });

  it("allows at most two same-origin redirects", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { location: "/v1/models-2" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(null, {
          status: 307,
          headers: { location: "/v1/models-3" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: [] }), { status: 200 }),
      );

    await expect(
      fetchProviderJson("https://api.example.com/v1/models", {}, {
        fetch,
        lookup: publicLookup,
        allowDocumentationRangeForTest: true,
      }),
    ).resolves.toEqual({ data: [] });
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("rejects cross-origin redirects before forwarding authorization", async () => {
    const fetch = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: { location: "https://other.example.com/v1/models" },
      }),
    );

    await expect(
      fetchProviderJson(
        "https://api.example.com/v1/models",
        { headers: { Authorization: "Bearer secret" } },
        {
          fetch,
          lookup: publicLookup,
          allowDocumentationRangeForTest: true,
        },
      ),
    ).rejects.toThrow("cross-origin");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("rejects a third redirect and responses above 2 MB", async () => {
    const redirects = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: { location: "/again" },
      }),
    );
    await expect(
      fetchProviderJson("https://api.example.com/start", {}, {
        fetch: redirects,
        lookup: publicLookup,
        allowDocumentationRangeForTest: true,
      }),
    ).rejects.toThrow("redirect");
    expect(redirects).toHaveBeenCalledTimes(3);

    const oversized = vi.fn().mockResolvedValue(
      new Response("{}", {
        status: 200,
        headers: { "content-length": String(2 * 1024 * 1024 + 1) },
      }),
    );
    await expect(
      fetchProviderJson("https://api.example.com/start", {}, {
        fetch: oversized,
        lookup: publicLookup,
        allowDocumentationRangeForTest: true,
      }),
    ).rejects.toThrow("too large");
  });
});
