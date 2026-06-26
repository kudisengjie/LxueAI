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
  providerModelId: string | null;
  modelDisplayName: string;
  pinned: boolean;
  updatedAt: string;
}

export interface ChatWorkspaceProps {
  userEmail?: string | null;
  isConfigured: boolean;
  visionEnabled: boolean;
  initialSessions: SessionSummary[];
  usage?: UsageSnapshot | null;
}
