import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import nextConfig from "../../next.config";
import { metadata } from "./layout";

const projectRoot = join(__dirname, "..", "..");

describe("application metadata assets", () => {
  it("serves a concrete favicon for browsers and shell icons", () => {
    const faviconPath = join(projectRoot, "public", "favicon.ico");

    expect(existsSync(faviconPath)).toBe(true);
    expect(statSync(faviconPath).size).toBeGreaterThan(0);
    expect(metadata.icons).toMatchObject({
      icon: "/favicon.ico",
      shortcut: "/favicon.ico",
      apple: "/lxueai-logo.png",
    });
  });

  it("pins the Next.js workspace root to this worktree", () => {
    expect(nextConfig.turbopack).toMatchObject({
      root: process.cwd(),
    });
  });
});
