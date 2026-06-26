import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { formatSessionModelDisplayName } from "./repository";

describe("formatSessionModelDisplayName", () => {
  it("formats known DeepSeek session model identifiers for the UI", () => {
    expect(formatSessionModelDisplayName("deepseek-v4-flash")).toBe(
      "DeepSeek V4 Flash",
    );
    expect(formatSessionModelDisplayName("deepseek-v4-pro")).toBe(
      "DeepSeek V4 Pro",
    );
  });

  it("falls back to the raw model identifier", () => {
    expect(formatSessionModelDisplayName("custom-model-1")).toBe(
      "custom-model-1",
    );
  });
});