import type { EvidenceItem } from "./types";

const evidencePriority: Record<EvidenceItem["kind"], number> = {
  image: 0,
  knowledge: 1,
  web: 2,
};

export function buildEvidenceContext(
  items: EvidenceItem[],
  maxChars = 9_000,
) {
  const ordered = [...items].sort(
    (left, right) =>
      evidencePriority[left.kind] - evidencePriority[right.kind],
  );
  let output = "";

  for (const [index, item] of ordered.entries()) {
    const source = item.sourceUrl ? `\nURL: ${item.sourceUrl}` : "";
    const block = `[${index + 1}] ${item.title} (${item.kind})${source}\n${item.content}\n\n`;
    const remaining = maxChars - output.length;

    if (remaining <= 0) {
      break;
    }

    output += block.slice(0, remaining);
  }

  return output.trimEnd();
}
