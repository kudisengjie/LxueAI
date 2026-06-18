export interface EvidenceItem {
  id: string;
  kind: "knowledge" | "image" | "web";
  title: string;
  content: string;
  sourceUrl?: string;
  metadata?: Record<string, unknown>;
}
