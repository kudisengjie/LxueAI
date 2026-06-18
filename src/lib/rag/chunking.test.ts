import { describe, expect, it } from "vitest";
import { chunkText } from "./chunking";

describe("chunkText", () => {
  it("splits long text into overlapping chunks with stable indexes", () => {
    const text = Array.from({ length: 120 }, (_, index) => `词${index}`).join(" ");

    const chunks = chunkText(text, { maxChars: 80, overlapChars: 20 });

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[0]).toMatchObject({ index: 0 });
    expect(chunks[1].index).toBe(1);
    expect(chunks[1].content.startsWith(chunks[0].content.slice(-20).trim().split(/\s+/)[0])).toBe(true);
  });

  it("normalizes whitespace and skips empty input", () => {
    expect(chunkText(" \n\t ")).toEqual([]);
    expect(chunkText("零雪\n\nAI\t知识库", { maxChars: 100, overlapChars: 10 })[0].content).toBe("零雪 AI 知识库");
  });
});
