import { describe, expect, it } from "vitest";

import { buildWorkspaceNavigation } from "./navigation";

describe("buildWorkspaceNavigation", () => {
  it("hides generation routes when feature flags are disabled", () => {
    const items = buildWorkspaceNavigation({
      authenticated: true,
      administrator: false,
      imageGeneration: false,
      videoGeneration: false,
      availableGenerationCapabilities: [],
    });

    expect(items.map((item) => item.id)).toEqual([
      "chat",
      "knowledge",
      "models",
      "account",
    ]);
  });

  it("shows enabled generation routes and admin navigation in order", () => {
    const items = buildWorkspaceNavigation({
      authenticated: true,
      administrator: true,
      imageGeneration: true,
      videoGeneration: true,
      availableGenerationCapabilities: [
        "image_generation",
        "video_generation",
      ],
    });

    expect(items.map((item) => item.id)).toEqual([
      "chat",
      "image-generation",
      "video-generation",
      "knowledge",
      "models",
      "admin",
      "account",
    ]);
  });

  it("hides generation routes when provider capabilities are unavailable", () => {
    const items = buildWorkspaceNavigation({
      authenticated: true,
      administrator: false,
      imageGeneration: true,
      videoGeneration: true,
      availableGenerationCapabilities: [],
    });

    expect(items.map((item) => item.id)).toEqual([
      "chat",
      "knowledge",
      "models",
      "account",
    ]);
  });

  it("links unauthenticated account navigation to the home page", () => {
    const items = buildWorkspaceNavigation({
      authenticated: false,
      administrator: false,
      imageGeneration: false,
      videoGeneration: false,
      availableGenerationCapabilities: [],
    });

    expect(items.find((item) => item.id === "account")?.href).toBe("/");
  });
});
