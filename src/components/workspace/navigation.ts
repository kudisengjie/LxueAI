import {
  Bot,
  Image,
  Library,
  Settings2,
  Shield,
  UserRound,
  Video,
} from "lucide-react";

import type {
  WorkspaceGenerationCapability,
  WorkspaceNavigationItem,
} from "./types";

interface BuildWorkspaceNavigationInput {
  authenticated: boolean;
  administrator: boolean;
  imageGeneration: boolean;
  videoGeneration: boolean;
  availableGenerationCapabilities: WorkspaceGenerationCapability[];
}

export function buildWorkspaceNavigation({
  authenticated,
  administrator,
  imageGeneration,
  videoGeneration,
  availableGenerationCapabilities,
}: BuildWorkspaceNavigationInput): WorkspaceNavigationItem[] {
  const hasImageGeneration = availableGenerationCapabilities.includes(
    "image_generation",
  );
  const hasVideoGeneration = availableGenerationCapabilities.includes(
    "video_generation",
  );
  const items: WorkspaceNavigationItem[] = [
    {
      id: "chat",
      label: "对话",
      href: "/",
      icon: Bot,
      group: "primary",
    },
  ];

  if (imageGeneration && hasImageGeneration) {
    items.push({
      id: "image-generation",
      label: "图像生成",
      href: "/create/image",
      icon: Image,
      group: "primary",
    });
  }

  if (videoGeneration && hasVideoGeneration) {
    items.push({
      id: "video-generation",
      label: "视频生成",
      href: "/create/video",
      icon: Video,
      group: "primary",
    });
  }

  items.push(
    {
      id: "knowledge",
      label: "知识库",
      href: "/knowledge",
      icon: Library,
      group: "secondary",
    },
    {
      id: "models",
      label: "模型与 API",
      href: "/settings/models",
      icon: Settings2,
      group: "secondary",
    },
  );

  if (administrator) {
    items.push({
      id: "admin",
      label: "管理后台",
      href: "/admin",
      icon: Shield,
      group: "secondary",
    });
  }

  items.push({
    id: "account",
    label: "账户",
    href: authenticated ? "/account" : "/",
    icon: UserRound,
    group: "secondary",
  });

  return items;
}
