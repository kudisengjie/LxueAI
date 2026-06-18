export interface TextChunk {
  index: number;
  content: string;
  startOffset: number;
  endOffset: number;
}

export interface ChunkTextOptions {
  maxChars?: number;
  overlapChars?: number;
}

const DEFAULT_MAX_CHARS = 1200;
const DEFAULT_OVERLAP_CHARS = 160;

export function normalizeTextForChunking(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

export function chunkText(text: string, options: ChunkTextOptions = {}): TextChunk[] {
  const normalized = normalizeTextForChunking(text);
  if (!normalized) {
    return [];
  }

  const maxChars = options.maxChars ?? DEFAULT_MAX_CHARS;
  const overlapChars = Math.min(options.overlapChars ?? DEFAULT_OVERLAP_CHARS, maxChars - 1);
  const chunks: TextChunk[] = [];
  let startOffset = 0;

  while (startOffset < normalized.length) {
    const targetEnd = Math.min(startOffset + maxChars, normalized.length);
    const naturalEnd = findNaturalBoundary(normalized, startOffset, targetEnd);
    const content = normalized.slice(startOffset, naturalEnd).trim();

    if (content) {
      chunks.push({
        index: chunks.length,
        content,
        startOffset,
        endOffset: naturalEnd,
      });
    }

    if (naturalEnd >= normalized.length) {
      break;
    }

    startOffset = Math.max(0, naturalEnd - overlapChars);
  }

  return chunks;
}

function findNaturalBoundary(text: string, start: number, targetEnd: number) {
  if (targetEnd >= text.length) {
    return text.length;
  }

  const sentenceBoundary = Math.max(
    text.lastIndexOf("。", targetEnd),
    text.lastIndexOf("！", targetEnd),
    text.lastIndexOf("？", targetEnd),
    text.lastIndexOf(".", targetEnd),
    text.lastIndexOf("!", targetEnd),
    text.lastIndexOf("?", targetEnd),
  );
  if (sentenceBoundary > start + 40) {
    return sentenceBoundary + 1;
  }

  const spaceBoundary = text.lastIndexOf(" ", targetEnd);
  if (spaceBoundary > start + 20) {
    return spaceBoundary;
  }

  return targetEnd;
}
