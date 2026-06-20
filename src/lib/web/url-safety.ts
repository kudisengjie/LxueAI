import { isIP } from "node:net";

import { isPublicAddress } from "@/lib/security/provider-url";

const blockedHosts = new Set(["localhost", "0.0.0.0", "::", "::1"]);

export function normalizePublicHttpUrl(value: string) {
  const url = new URL(value);

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only HTTP URLs are allowed");
  }

  const host = url.hostname
    .replace(/^\[|\]$/g, "")
    .replace(/\.$/, "")
    .toLowerCase();
  const ipVersion = isIP(host);

  if (
    blockedHosts.has(host) ||
    host.endsWith(".localhost") ||
    (ipVersion > 0 && !isPublicAddress(host))
  ) {
    throw new Error("Private destinations are not allowed");
  }

  url.hash = "";
  return url.toString();
}
