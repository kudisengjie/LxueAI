import "server-only";

export interface ExtractedDocument {
  text: string;
  mimeType: string;
  fileName: string;
  byteSize: number;
}

const TEXT_MIME_TYPES = new Set(["text/plain", "text/markdown", "application/markdown"]);

export async function extractTextFromUpload(file: File): Promise<ExtractedDocument> {
  const buffer = Buffer.from(await file.arrayBuffer());
  const fileName = file.name || "untitled";
  const mimeType = file.type || inferMimeType(fileName);
  const text = await extractText(buffer, fileName, mimeType);

  return {
    text,
    mimeType,
    fileName,
    byteSize: file.size,
  };
}

async function extractText(buffer: Buffer, fileName: string, mimeType: string) {
  const lowerName = fileName.toLowerCase();

  if (mimeType === "application/pdf" || lowerName.endsWith(".pdf")) {
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      return normalizeExtractedText(result.text);
    } finally {
      await parser.destroy();
    }
  }

  if (
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    lowerName.endsWith(".docx")
  ) {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    return normalizeExtractedText(result.value);
  }

  if (TEXT_MIME_TYPES.has(mimeType) || lowerName.endsWith(".md") || lowerName.endsWith(".txt")) {
    return normalizeExtractedText(new TextDecoder().decode(buffer));
  }

  throw new Error("Unsupported file type. Upload PDF, DOCX, Markdown, or TXT files.");
}

function inferMimeType(fileName: string) {
  const lowerName = fileName.toLowerCase();
  if (lowerName.endsWith(".pdf")) return "application/pdf";
  if (lowerName.endsWith(".docx")) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  if (lowerName.endsWith(".md")) return "text/markdown";
  return "text/plain";
}

function normalizeExtractedText(text: string) {
  return text.replace(/\u0000/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
