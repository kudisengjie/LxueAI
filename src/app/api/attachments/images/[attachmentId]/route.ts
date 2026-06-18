import { z } from "zod";

import {
  deleteAttachment,
  getOwnedAttachment,
} from "@/lib/attachments/repository";
import { getSupabaseServerEnv } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const attachmentIdSchema = z.string().uuid();

export async function DELETE(
  _request: Request,
  context: {
    params: Promise<{
      attachmentId: string;
    }>;
  },
) {
  if (!getSupabaseServerEnv()) {
    return Response.json(
      { error: "Supabase is not configured." },
      { status: 500 },
    );
  }

  const { attachmentId: rawAttachmentId } = await context.params;
  const parsedAttachmentId = attachmentIdSchema.safeParse(rawAttachmentId);

  if (!parsedAttachmentId.success) {
    return Response.json({ error: "Invalid attachment id." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError || !userData.user) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  const attachment = await getOwnedAttachment(
    admin,
    userData.user.id,
    parsedAttachmentId.data,
  );

  if (!attachment) {
    return Response.json({ error: "Attachment not found." }, { status: 404 });
  }

  const { error: storageError } = await admin.storage
    .from("knowledge")
    .remove([attachment.storage_path]);

  if (storageError) {
    return Response.json(
      { error: "Unable to remove the stored image." },
      { status: 502 },
    );
  }

  await deleteAttachment(admin, userData.user.id, attachment.id);
  return new Response(null, { status: 204 });
}
