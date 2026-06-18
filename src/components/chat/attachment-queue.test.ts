import { describe, expect, it } from "vitest";

import { appendImageFiles } from "./attachment-queue";

describe("appendImageFiles", () => {
  it("keeps image files and enforces four attachments", () => {
    const files = Array.from(
      { length: 5 },
      (_, index) => new File(["x"], `${index}.png`, { type: "image/png" }),
    );

    const result = appendImageFiles([], files, 4);

    expect(result).toHaveLength(4);
  });

  it("ignores non-image files and duplicate name-size pairs", () => {
    const image = new File(["x"], "a.png", { type: "image/png" });
    const text = new File(["x"], "a.txt", { type: "text/plain" });

    expect(appendImageFiles([image], [image, text], 4)).toEqual([image]);
  });
});
