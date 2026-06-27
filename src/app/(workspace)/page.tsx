import { LoginWorkspaceState } from "@/components/auth/login-workspace-state";
import { ChatShell } from "@/components/chat/chat-shell";
import type { AvailableChatModel } from "@/components/chat/types";
import { listRecentSessions } from "@/lib/chat/repository";
import { isSupabaseConfigured } from "@/lib/env";
import { listAvailableChatModels } from "@/lib/model-settings/service";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getUsageSnapshot } from "@/lib/usage/repository";
import { isVisionConfigured } from "@/lib/vision/client";

interface HomeProps {
  searchParams?: Promise<{
    session?: string | string[];
  }>;
}

function buildDefaultChatModels(visionEnabled: boolean): AvailableChatModel[] {
  const sharedCapabilities: AvailableChatModel["capabilities"] = visionEnabled
    ? ["chat", "reasoning", "tools", "vision"]
    : ["chat", "reasoning", "tools"];

  return [
    {
      id: "deepseek-v4-flash",
      displayName: "DeepSeek V4 Flash",
      source: "platform",
      capabilities: sharedCapabilities,
    },
    {
      id: "deepseek-v4-pro",
      displayName: "DeepSeek V4 Pro",
      source: "platform",
      capabilities: sharedCapabilities,
    },
  ];
}

function getUserDisplayName(user: { phone?: string | null; email?: string | null }) {
  return user.phone ?? user.email ?? null;
}

export default async function Home({ searchParams }: HomeProps) {
  const configured = isSupabaseConfigured();
  const visionEnabled = isVisionConfigured();
  const params = await searchParams;
  const requestedSession = Array.isArray(params?.session)
    ? params?.session[0]
    : params?.session;
  let userDisplayName: string | null = null;
  let initialSessions: Awaited<ReturnType<typeof listRecentSessions>> = [];
  let usage: Awaited<ReturnType<typeof getUsageSnapshot>> | null = null;
  let availableModels = buildDefaultChatModels(visionEnabled);

  if (configured) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        const admin = createSupabaseAdminClient();
        userDisplayName = getUserDisplayName(data.user);
        initialSessions = await listRecentSessions(supabase, data.user.id);
        usage = await getUsageSnapshot(admin, data.user.id);
        availableModels = await listAvailableChatModels(admin, data.user.id);
      }
    } catch {
      userDisplayName = null;
    }
  }

  const initialSessionId =
    requestedSession && initialSessions.some((session) => session.id === requestedSession)
      ? requestedSession
      : undefined;

  if (!userDisplayName && configured) {
    return <LoginWorkspaceState configured={configured} />;
  }

  return (
    <ChatShell
      userEmail={userDisplayName ?? "本地测试模式"}
      isConfigured={configured}
      availableModels={availableModels}
      defaultModelId={availableModels[0]?.id}
      initialSessionId={initialSessionId}
      initialSessions={initialSessions}
      usage={usage}
    />
  );
}
