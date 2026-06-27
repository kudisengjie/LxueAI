import "server-only";

import { NextResponse } from "next/server";

import { AdminAccessError, requireAdminUser } from "@/lib/auth/admin";

export async function requireAdminForApi() {
  try {
    const user = await requireAdminUser();
    return { user };
  } catch (error) {
    if (error instanceof AdminAccessError) {
      return {
        error: NextResponse.json(
          { error: error.status === 401 ? "Unauthorized." : "Forbidden." },
          { status: error.status },
        ),
      };
    }

    return {
      error: NextResponse.json(
        { error: "Unable to verify administrator access." },
        { status: 500 },
      ),
    };
  }
}
