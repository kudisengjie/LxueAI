import { describe, expect, it } from "vitest";

import { getRevokedPreviewUrls } from "./workspace-state";

describe("workspace attachment preview URL lifecycle", () => {
  it("revokes removed blob URLs while preserving active previews", () => {
    const result = getRevokedPreviewUrls(
      new Set(["blob:old", "blob:keep", "https://example.com/remote.png"]),
      [
        { previewUrl: "blob:keep" },
        { previewUrl: "blob:new" },
      ],
    );

    expect([...result.nextPreviewUrls]).toEqual(["blob:keep", "blob:new"]);
    expect(result.revokedPreviewUrls).toEqual(["blob:old"]);
  });

  it("revokes every tracked blob URL when attachments are cleared", () => {
    const result = getRevokedPreviewUrls(
      new Set(["blob:first", "blob:second"]),
      [],
    );

    expect([...result.nextPreviewUrls]).toEqual([]);
    expect(result.revokedPreviewUrls).toEqual(["blob:first", "blob:second"]);
  });
});