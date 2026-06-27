import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { resolveLegacyDeepSeekSelection } from "./chat-resolution";

describe("resolveLegacyDeepSeekSelection", () => {
  it("keeps old DeepSeek string ids and catalog fallback ids working", () => {
    expect(resolveLegacyDeepSeekSelection("deepseek-v4-flash", "thinking")).toBe("deepseek-v4-flash");
    expect(resolveLegacyDeepSeekSelection("deepseek:deepseek-v4-pro", "fast")).toBe("deepseek-v4-pro");
  });

  it("falls back from mode when no provider model is selected", () => {
    expect(resolveLegacyDeepSeekSelection(undefined, "fast")).toBe("deepseek-v4-flash");
    expect(resolveLegacyDeepSeekSelection(undefined, "thinking")).toBe("deepseek-v4-pro");
  });

  it("does not treat database UUIDs as legacy DeepSeek selections", () => {
    expect(resolveLegacyDeepSeekSelection("00000000-0000-4000-8000-000000000099", "fast")).toBeNull();
  });
});
