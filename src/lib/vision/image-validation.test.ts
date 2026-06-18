import { describe, expect, it } from "vitest";

import { validateImageUpload } from "./image-validation";

describe("validateImageUpload", () => {
  it("accepts PNG bytes with a valid MIME type", () => {
    const bytes = Uint8Array.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);

    expect(
      validateImageUpload({
        bytes,
        mimeType: "image/png",
        size: bytes.length,
      }),
    ).toBe("image/png");
  });

  it("accepts a valid WebP container signature", () => {
    const bytes = Uint8Array.from([
      0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    ]);

    expect(
      validateImageUpload({
        bytes,
        mimeType: "image/webp",
        size: bytes.length,
      }),
    ).toBe("image/webp");
  });

  it("rejects MIME spoofing and oversized files", () => {
    expect(() =>
      validateImageUpload({
        bytes: Uint8Array.from([0xff, 0xd8, 0xff]),
        mimeType: "image/png",
        size: 3,
      }),
    ).toThrow("does not match");

    expect(() =>
      validateImageUpload({
        bytes: Uint8Array.from([0xff, 0xd8, 0xff]),
        mimeType: "image/jpeg",
        size: 20,
        maxBytes: 10,
      }),
    ).toThrow("too large");
  });
});
