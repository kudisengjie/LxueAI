import type { LucideIcon } from "lucide-react";

export type WorkspacePageId =
  | "chat"
  | "image-generation"
  | "video-generation"
  | "knowledge"
  | "models"
  | "admin"
  | "account";

export type WorkspaceDrawerId = "knowledge" | "tools" | "session" | null;

export interface WorkspaceFeatureFlags {
  imageGeneration: boolean;
  videoGeneration: boolean;
}

export type WorkspaceGenerationCapability =
  | "image_generation"
  | "video_generation";

export interface WorkspaceNavigationItem {
  id: WorkspacePageId;
  label: string;
  href: string;
  icon: LucideIcon;
  group: "primary" | "secondary";
}
