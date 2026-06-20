import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  enforceRateLimit,
  isRateLimitExceeded,
  rateLimitPolicies,
} from "./rate-limit";

const originalSalt = process.env.RATE_LIMIT_HASH_SALT;

afterEach(() => {
  if (originalSalt === undefined) {
    delete process.env.RATE_LIMIT_HASH_SALT;
  } else {
    process.env.RATE_LIMIT_HASH_SALT = originalSalt;
  }
});

describe("rate limits", () => {
  it("blocks the next request when the window count reached the policy maximum", () => {
    expect(
      isRateLimitExceeded(
        rateLimitPolicies.providerValidation.maxRequests,
        rateLimitPolicies.providerValidation,
      ),
    ).toBe(true);
    expect(
      isRateLimitExceeded(
        rateLimitPolicies.providerValidation.maxRequests - 1,
        rateLimitPolicies.providerValidation,
      ),
    ).toBe(false);
  });

  it("hashes the IP, scopes by user, and records an allowed request", async () => {
    process.env.RATE_LIMIT_HASH_SALT = "test-salt";
    const insert = vi.fn().mockResolvedValue({ error: null });
    const terminal = Promise.resolve({ count: 2, error: null });
    const gte = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue(terminal),
      is: vi.fn().mockReturnValue(terminal),
    });
    const query = {
      eq: vi.fn().mockReturnThis(),
      gte,
    };
    const from = vi
      .fn()
      .mockReturnValueOnce({
        select: vi.fn().mockReturnValue(query),
      })
      .mockReturnValueOnce({ insert });

    await enforceRateLimit({
      client: { from } as never,
      action: "providerValidation",
      userId: "user-1",
      ip: "203.0.113.20",
      now: new Date("2026-06-20T00:00:00.000Z"),
    });

    expect(insert).toHaveBeenCalledWith({
      user_id: "user-1",
      ip_hash: expect.stringMatching(/^[a-f0-9]{64}$/),
      action: "providerValidation",
    });
  });

  it("fails closed for missing salt, database errors, and a reached limit", async () => {
    await expect(
      enforceRateLimit({
        client: {} as never,
        action: "chat",
        ip: "203.0.113.20",
      }),
    ).rejects.toThrow("RATE_LIMIT_HASH_SALT");

    process.env.RATE_LIMIT_HASH_SALT = "test-salt";
    const databaseFailure = createRateLimitClient({
      count: null,
      error: new Error("database unavailable"),
    });
    await expect(
      enforceRateLimit({
        client: databaseFailure as never,
        action: "chat",
        ip: "203.0.113.20",
      }),
    ).rejects.toThrow("database unavailable");

    const limited = createRateLimitClient({
      count: rateLimitPolicies.chat.maxRequests,
      error: null,
    });
    await expect(
      enforceRateLimit({
        client: limited as never,
        action: "chat",
        ip: "203.0.113.20",
      }),
    ).rejects.toMatchObject({ code: "rate_limited", status: 429 });
  });
});

function createRateLimitClient(result: {
  count: number | null;
  error: Error | null;
}) {
  const terminal = Promise.resolve(result);
  const scoped = {
    eq: vi.fn().mockReturnValue(terminal),
    is: vi.fn().mockReturnValue(terminal),
  };
  const query = {
    eq: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnValue(scoped),
  };
  return {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue(query),
      insert: vi.fn(),
    }),
  };
}
