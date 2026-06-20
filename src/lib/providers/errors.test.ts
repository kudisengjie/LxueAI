import { describe, expect, it } from "vitest";

import {
  ProviderError,
  shouldRetryProviderError,
} from "./errors";

describe("provider errors", () => {
  it("preserves normalized code, status, message, and cause", () => {
    const cause = new Error("upstream detail");
    const error = new ProviderError(
      "invalid_credential",
      "凭据无效。",
      401,
      cause,
    );

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("ProviderError");
    expect(error.code).toBe("invalid_credential");
    expect(error.status).toBe(401);
    expect(error.message).toBe("凭据无效。");
    expect(error.cause).toBe(cause);
  });

  it("retries only transient errors once", () => {
    for (const code of [
      "rate_limited",
      "provider_timeout",
      "provider_unavailable",
    ] as const) {
      expect(
        shouldRetryProviderError(new ProviderError(code), 0),
      ).toBe(true);
      expect(
        shouldRetryProviderError(new ProviderError(code), 1),
      ).toBe(false);
    }
    expect(
      shouldRetryProviderError(
        new ProviderError("invalid_credential"),
        0,
      ),
    ).toBe(false);
  });
});
