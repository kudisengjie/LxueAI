import type { UsageSnapshot } from "@/lib/usage/repository";

export type ChatMode = "fast" | "thinking";
export type WorkspacePanelTab = "knowledge" | "tools" | "settings";

export interface PendingAttachment {
  localId: string;
  file: File;
  previewUrl: string;
  status: "queued" | "uploading" | "ready" | "failed";
  attachmentId?: string;
  error?: string;
}

export interface SessionSummary {
  id: string;
  title: string;
  model: string;
  pinned: boolean;
  updated_at: string;
}

export interface ChatWorkspaceProps {
  userEmail?: string | null;
  isConfigured: boolean;
  visionEnabled: boolean;
  initialSessions: SessionSummary[];
  usage?: UsageSnapshot | null;
}
