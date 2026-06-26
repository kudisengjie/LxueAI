import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createSupabaseAdminClient: vi.fn(),
  getCurrentUser: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: mocks.createSupabaseAdminClient,
}));
vi.mock("@/lib/supabase/server", () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

import {
  AdminAccessError,
  canAccessAdminNavigation,
  parseAdminEmails,
  requireAdminUser,
  resolveAdminAccess,
} from "./admin";

function createAdminClient(options?: {
  role?: string | null;
  roleError?: unknown;
  promotionError?: unknown;
}) {
  const maybeSingle = vi.fn().mockResolvedValue({
    data:
      options?.role === null
        ? null
        : { role: options?.role ?? "user" },
    error: options?.roleError ?? null,
  });
  const readEq = vi.fn().mockReturnValue({ maybeSingle });
  const select = vi.fn().mockReturnValue({ eq: readEq });
  const promotionEq = vi.fn().mockResolvedValue({
    error: options?.promotionError ?? null,
  });
  const update = vi.fn().mockReturnValue({ eq: promotionEq });
  const from = vi.fn().mockReturnValue({ select, update });

  return {
    client: { from },
    from,
    update,
    promotionEq,
  };
}

describe("parseAdminEmails", () => {
  it("normalizes, removes blanks and duplicates, and preserves first occurrence", () => {
    expect(
      parseAdminEmails(
        " Owner@Example.com, ,ops@example.com,OWNER@example.com, Ops@Example.com ",
      ),
    ).toEqual(["owner@example.com", "ops@example.com"]);
  });
});

describe("resolveAdminAccess", () => {
  it("allows a database administrator without bootstrap promotion", async () => {
    const readRole = vi.fn().mockResolvedValue("admin");

    await expect(
      resolveAdminAccess({
        user: { id: "u1", email: "member@example.com" },
        adminEmails: [],
        readRole,
      }),
    ).resolves.toEqual({ allowed: true, bootstrap: false });
    expect(readRole).toHaveBeenCalledWith("u1");
  });

  it("reads the role before allowing a normalized bootstrap email", async () => {
    const readRole = vi.fn().mockResolvedValue("user");

    await expect(
      resolveAdminAccess({
        user: { id: "u1", email: " Owner@Example.com " },
        adminEmails: ["owner@example.com"],
        readRole,
      }),
    ).resolves.toEqual({ allowed: true, bootstrap: true });
    expect(readRole).toHaveBeenCalledOnce();
  });

  it("denies a non-admin user outside the bootstrap allowlist", async () => {
    await expect(
      resolveAdminAccess({
        user: { id: "u1", email: "member@example.com" },
        adminEmails: ["owner@example.com"],
        readRole: vi.fn().mockResolvedValue("user"),
      }),
    ).resolves.toEqual({ allowed: false, bootstrap: false });
  });
});

describe("AdminAccessError", () => {
  it.each([
    [401, "Unauthorized"],
    [403, "Forbidden"],
  ] as const)("maps status %s to %s", (status, message) => {
    const error = new AdminAccessError(status);

    expect(error.status).toBe(status);
    expect(error.message).toBe(message);
  });
});

describe("requireAdminUser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.ADMIN_EMAILS;
  });

  it("rejects an unauthenticated request with status 401", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);

    await expect(requireAdminUser()).rejects.toMatchObject({
      status: 401,
      message: "Unauthorized",
    });
    expect(mocks.createSupabaseAdminClient).not.toHaveBeenCalled();
  });

  it("returns a database administrator without promoting the profile", async () => {
    const user = { id: "u1", email: "member@example.com" };
    const admin = createAdminClient({ role: "admin" });
    mocks.getCurrentUser.mockResolvedValue(user);
    mocks.createSupabaseAdminClient.mockReturnValue(admin.client);

    await expect(requireAdminUser()).resolves.toBe(user);
    expect(admin.update).not.toHaveBeenCalled();
  });

  it("rejects a non-admin request with status 403", async () => {
    const admin = createAdminClient({ role: "user" });
    mocks.getCurrentUser.mockResolvedValue({
      id: "u1",
      email: "member@example.com",
    });
    mocks.createSupabaseAdminClient.mockReturnValue(admin.client);

    await expect(requireAdminUser()).rejects.toMatchObject({
      status: 403,
      message: "Forbidden",
    });
  });

  it("promotes and returns an authenticated bootstrap allowlist user", async () => {
    const user = { id: "u1", email: "Owner@Example.com" };
    const admin = createAdminClient({ role: "user" });
    process.env.ADMIN_EMAILS = "owner@example.com";
    mocks.getCurrentUser.mockResolvedValue(user);
    mocks.createSupabaseAdminClient.mockReturnValue(admin.client);

    await expect(requireAdminUser()).resolves.toBe(user);
    expect(admin.from).toHaveBeenCalledWith("profiles");
    expect(admin.update).toHaveBeenCalledWith({ role: "admin" });
    expect(admin.promotionEq).toHaveBeenCalledWith("id", "u1");
  });

  it("turns profile read failures into a generic server error", async () => {
    const admin = createAdminClient({
      roleError: new Error("sensitive database detail"),
    });
    mocks.getCurrentUser.mockResolvedValue({
      id: "u1",
      email: "member@example.com",
    });
    mocks.createSupabaseAdminClient.mockReturnValue(admin.client);

    await expect(requireAdminUser()).rejects.toEqual(
      new Error("Unable to verify administrator access."),
    );
  });

  it("fails closed when bootstrap promotion fails", async () => {
    const admin = createAdminClient({
      role: "user",
      promotionError: new Error("sensitive database detail"),
    });
    process.env.ADMIN_EMAILS = "owner@example.com";
    mocks.getCurrentUser.mockResolvedValue({
      id: "u1",
      email: "owner@example.com",
    });
    mocks.createSupabaseAdminClient.mockReturnValue(admin.client);

    await expect(requireAdminUser()).rejects.toEqual(
      new Error("Unable to grant administrator access."),
    );
  });
});
describe("canAccessAdminNavigation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.ADMIN_EMAILS;
  });

  it("returns false for unauthenticated and forbidden users", async () => {
    mocks.getCurrentUser.mockResolvedValueOnce(null);

    await expect(canAccessAdminNavigation()).resolves.toBe(false);

    const admin = createAdminClient({ role: "user" });
    mocks.getCurrentUser.mockResolvedValueOnce({
      id: "u1",
      email: "member@example.com",
    });
    mocks.createSupabaseAdminClient.mockReturnValueOnce(admin.client);

    await expect(canAccessAdminNavigation()).resolves.toBe(false);
  });

  it("returns true for administrators", async () => {
    const user = { id: "u1", email: "owner@example.com" };
    const admin = createAdminClient({ role: "admin" });
    mocks.getCurrentUser.mockResolvedValue(user);
    mocks.createSupabaseAdminClient.mockReturnValue(admin.client);

    await expect(canAccessAdminNavigation()).resolves.toBe(true);
  });

  it("rethrows unexpected role read failures", async () => {
    const admin = createAdminClient({
      roleError: new Error("database unavailable"),
    });
    mocks.getCurrentUser.mockResolvedValue({
      id: "u1",
      email: "owner@example.com",
    });
    mocks.createSupabaseAdminClient.mockReturnValue(admin.client);

    await expect(canAccessAdminNavigation()).rejects.toEqual(
      new Error("Unable to verify administrator access."),
    );
  });
});
