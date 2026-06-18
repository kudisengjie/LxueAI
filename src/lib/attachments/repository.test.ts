import { describe, expect, it } from "vitest";

import { attachmentToEvidence } from "./repository";

describe("attachmentToEvidence", () => {
  it("converts a ready visual analysis into image evidence", () => {
    expect(
      attachmentToEvidence({
        id: "a1",
        status: "ready",
        analysis: {
          description: "A chart",
          ocrText: "Revenue 2026",
          objects: ["chart"],
          uncertainties: [],
        },
      }),
    ).toMatchObject({
      id: "a1",
      kind: "image",
      title: "图片分析",
    });
  });

  it("includes OCR and uncertainty details in the evidence content", () => {
    const evidence = attachmentToEvidence({
      id: "a1",
      status: "ready",
      analysis: {
        description: "A blurred dashboard",
        ocrText: "Revenue 2026",
        objects: ["chart"],
        uncertainties: ["small labels are unclear"],
      },
    });

    expect(evidence.content).toContain("Revenue 2026");
    expect(evidence.content).toContain("small labels are unclear");
  });

  it("rejects unfinished attachments", () => {
    expect(() =>
      attachmentToEvidence({
        id: "a1",
        status: "analyzing",
        analysis: null,
      }),
    ).toThrow();
  });

  it("rejects malformed visual analysis", () => {
    expect(() =>
      attachmentToEvidence({
        id: "a1",
        status: "ready",
        analysis: { description: 42 },
      }),
    ).toThrow("invalid");
  });
});
