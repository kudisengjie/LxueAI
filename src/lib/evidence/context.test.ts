import { describe, expect, it } from "vitest";

import { buildEvidenceContext } from "./context";
import type { EvidenceItem } from "./types";

describe("buildEvidenceContext", () => {
  it("keeps image evidence before knowledge and web evidence", () => {
    const items: EvidenceItem[] = [
      {
        id: "w1",
        kind: "web",
        title: "Web",
        content: "web evidence",
        sourceUrl: "https://example.com",
      },
      {
        id: "k1",
        kind: "knowledge",
        title: "Doc",
        content: "knowledge evidence",
      },
      {
        id: "i1",
        kind: "image",
        title: "Image",
        content: "image evidence",
      },
    ];

    const result = buildEvidenceContext(items, 200);

    expect(result.indexOf("Image")).toBeLessThan(result.indexOf("Doc"));
    expect(result.indexOf("Doc")).toBeLessThan(result.indexOf("Web"));
  });

  it("does not exceed the character budget", () => {
    const result = buildEvidenceContext(
      [
        {
          id: "i1",
          kind: "image",
          title: "Image",
          content: "x".repeat(500),
        },
      ],
      120,
    );

    expect(result.length).toBeLessThanOrEqual(120);
  });
});
