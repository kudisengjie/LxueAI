import { describe, expect, it } from "vitest";

import {
  classifyDeepSeekError,
  shouldRetryDeepSeekError,
  type DeepSeekErrorCode,
} from "./deepseek-errors";

describe("classifyDeepSeekError", () => {
  it.each([401, 403])("classifies status %s as auth_error", (status) => {
    expect(classifyDeepSeekError({ status })).toBe("auth_error");
  });

  it("classifies status 402 as quota_error", () => {
    expect(classifyDeepSeekError({ status: 402 })).toBe("quota_error");
  });

  it("classifies status 429 as rate_limited", () => {
    expect(classifyDeepSeekError({ status: 429 })).toBe("rate_limited");
  });

  it("classifies AbortError as provider_timeout", () => {
    expect(classifyDeepSeekError({ name: "AbortError" })).toBe(
      "provider_timeout",
    );
  });

  it("classifies timeout text as provider_timeout", () => {
    expect(classifyDeepSeekError(new Error("DeepSeek request timed out"))).toBe(
      "provider_timeout",
    );
  });

  it("classifies provider 5xx errors as provider_unavailable", () => {
    expect(classifyDeepSeekError({ status: 503 })).toBe(
      "provider_unavailable",
    );
  });

  it("classifies a status 400 tool error as invalid_tool_call", () => {
    expect(
      classifyDeepSeekError({
        status: 400,
        message: "Invalid tool call arguments",
      }),
    ).toBe("invalid_tool_call");
  });

  it("classifies an empty provider response as empty_response", () => {
    expect(classifyDeepSeekError(new Error("Empty response from DeepSeek"))).toBe(
      "empty_response",
    );
  });

  it("classifies unknown errors as provider_unavailable", () => {
    expect(classifyDeepSeekError(new Error("Unknown provider failure"))).toBe(
      "provider_unavailable",
    );
  });
});

describe("shouldRetryDeepSeekError", () => {
  const retryable: DeepSeekErrorCode[] = [
    "rate_limited",
    "provider_timeout",
    "provider_unavailable",
  ];
  const nonRetryable: DeepSeekErrorCode[] = [
    "auth_error",
    "quota_error",
    "empty_response",
    "invalid_tool_call",
  ];

  it.each(retryable)("retries %s", (code) => {
    expect(shouldRetryDeepSeekError(code)).toBe(true);
  });

  it.each(nonRetryable)("does not retry %s", (code) => {
    expect(shouldRetryDeepSeekError(code)).toBe(false);
  });
});
