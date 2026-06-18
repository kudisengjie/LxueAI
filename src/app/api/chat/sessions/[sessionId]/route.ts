import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const paramsSchema = z.object({
  sessionId: z.string().uuid(),
});

export async function GET(_request: Request, context: { params: Promise<{ sessionId: string }> }) {
  if (!isSupabaseConfigured()) {
    return Response.json({ error: "Supabase is not configured." }, { status: 500 });
  }

  const params = paramsSchema.safeParse(await context.params);
  if (!params.success) {
    return Response.json({ error: "Invalid session id." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("chat_messages")
    .select("id, role, parts, metadata, created_at")
    .eq("session_id", params.data.sessionId)
    .eq("user_id", userData.user.id)
    .order("created_at", { ascending: true });

  if (error) {
    return Response.json({ error: "Failed to load messages." }, { status: 500 });
  }

  return Response.json({
    messages: data.map((message) => ({
      id: message.id,
      role: message.role,
      parts: message.parts ?? [],
      metadata: message.metadata ?? undefined,
    })),
  });
}
