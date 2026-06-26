import { ChatShell } from "@/components/chat/chat-shell";
import type { AvailableChatModel } from "@/components/chat/types";
import { isSupabaseConfigured } from "@/lib/env";
import { listRecentSessions } from "@/lib/chat/repository";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getUsageSnapshot } from "@/lib/usage/repository";
import { isVisionConfigured } from "@/lib/vision/client";

interface HomeProps {
  searchParams?: Promise<{
    session?: string | string[];
  }>;
}

const DEFAULT_MODEL_ID = "deepseek-v4-flash";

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

export default async function Home({ searchParams }: HomeProps) {
  const configured = isSupabaseConfigured();
  const visionEnabled = isVisionConfigured();
  const params = await searchParams;
  const requestedSession = Array.isArray(params?.session)
    ? params?.session[0]
    : params?.session;
  let userEmail: string | null = null;
  let initialSessions: Awaited<ReturnType<typeof listRecentSessions>> = [];
  let usage: Awaited<ReturnType<typeof getUsageSnapshot>> | null = null;

  if (configured) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        userEmail = data.user.email ?? null;
        initialSessions = await listRecentSessions(supabase, data.user.id);
        usage = await getUsageSnapshot(supabase, data.user.id);
      }
    } catch {
      userEmail = null;
    }
  }

  const initialSessionId = requestedSession && initialSessions.some((session) => session.id === requestedSession)
    ? requestedSession
    : undefined;

  return (
    <ChatShell
      userEmail={userEmail}
      isConfigured={configured}
      availableModels={buildDefaultChatModels(visionEnabled)}
      defaultModelId={DEFAULT_MODEL_ID}
      initialSessionId={initialSessionId}
      initialSessions={initialSessions}
      usage={usage}
    />
  );
}