import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { normalizePublicHttpUrl } from "./url-safety";

describe("normalizePublicHttpUrl", () => {
  it("accepts public HTTP URLs and removes fragments", () => {
    expect(normalizePublicHttpUrl("https://example.com/a#part")).toBe(
      "https://example.com/a",
    );
  });

  it.each([
    "http://127.0.0.1/a",
    "http://192.168.1.10/a",
    "http://localhost/a",
    "http://localhost./a",
    "http://[::1]/a",
    "http://[::ffff:127.0.0.1]/a",
    "file:///etc/passwd",
  ])("rejects local and private destination %s", (url) => {
    expect(() => normalizePublicHttpUrl(url)).toThrow();
  });
});
