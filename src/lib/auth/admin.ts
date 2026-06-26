import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/supabase/server";

const ROLE_READ_ERROR = "Unable to verify administrator access.";
const ROLE_PROMOTION_ERROR = "Unable to grant administrator access.";

export function parseAdminEmails(
  value = process.env.ADMIN_EMAILS ?? "",
): string[] {
  return [
    ...new Set(
      value
        .split(",")
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
}

export async function resolveAdminAccess(input: {
  user: { id: string; email?: string | null };
  adminEmails: string[];
  readRole(userId: string): Promise<string | null>;
}) {
  const role = await input.readRole(input.user.id);
  if (role === "admin") {
    return { allowed: true, bootstrap: false };
  }

  const normalizedEmail = input.user.email?.trim().toLowerCase();
  const adminEmails = new Set(
    input.adminEmails
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
  const bootstrap = Boolean(
    normalizedEmail && adminEmails.has(normalizedEmail),
  );

  return { allowed: bootstrap, bootstrap };
}

export class AdminAccessError extends Error {
  constructor(readonly status: 401 | 403) {
    super(status === 401 ? "Unauthorized" : "Forbidden");
    this.name = "AdminAccessError";
  }
}

export async function requireAdminUser() {
  const user = await getCurrentUser();
  if (!user) {
    throw new AdminAccessError(401);
  }

  const admin = createSupabaseAdminClient();
  const access = await resolveAdminAccess({
    user,
    adminEmails: parseAdminEmails(),
    readRole: async (userId) => {
      try {
        const { data, error } = await admin
          .from("profiles")
          .select("role")
          .eq("id", userId)
          .maybeSingle();

        if (error) {
          throw error;
        }
        return data?.role ?? null;
      } catch {
        throw new Error(ROLE_READ_ERROR);
      }
    },
  });

  if (!access.allowed) {
    throw new AdminAccessError(403);
  }

  if (access.bootstrap) {
    try {
      const { error } = await admin
        .from("profiles")
        .update({ role: "admin" })
        .eq("id", user.id);

      if (error) {
        throw error;
      }
    } catch {
      throw new Error(ROLE_PROMOTION_ERROR);
    }
  }

  return user;
}
export async function canAccessAdminNavigation() {
  try {
    await requireAdminUser();
    return true;
  } catch (error) {
    if (
      error instanceof AdminAccessError &&
      (error.status === 401 || error.status === 403)
    ) {
      return false;
    }

    throw error;
  }
}
