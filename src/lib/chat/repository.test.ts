import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  formatSessionModelDisplayName,
  listRecentSessions,
} from "./repository";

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

describe("listRecentSessions", () => {
  it("preserves null provider model identifiers in the UI session DTO", async () => {
    const query = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: [
          {
            id: "session-1",
            title: "Legacy session",
            model: "deepseek-v4-flash",
            provider_model_id: null,
            pinned: false,
            updated_at: "2026-06-26T00:00:00.000Z",
          },
        ],
        error: null,
      }),
    };
    const client = {
      from: vi.fn().mockReturnValue(query),
    };

    const sessions = await listRecentSessions(client as never, "user-1");

    expect(sessions).toEqual([
      {
        id: "session-1",
        title: "Legacy session",
        providerModelId: null,
        modelDisplayName: "DeepSeek V4 Flash",
        pinned: false,
        updatedAt: "2026-06-26T00:00:00.000Z",
      },
    ]);
  });
});
