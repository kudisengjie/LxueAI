import { isIP } from "node:net";

const blockedHosts = new Set(["localhost", "0.0.0.0", "::", "::1"]);

function isBlockedIpv4(host: string) {
  const octets = host.split(".").map(Number);
  const [first, second] = octets;

  return (
    first === 0 ||
    first === 10 ||
    first === 127 ||
    (first === 100 && second >= 64 && second <= 127) ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168) ||
    (first === 198 && (second === 18 || second === 19)) ||
    first >= 224
  );
}

function isBlockedIpv6(host: string) {
  const normalized = host.toLowerCase();

  return (
    normalized === "::" ||
    normalized === "::1" ||
    normalized.startsWith("::ffff:") ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    normalized.startsWith("fe8") ||
    normalized.startsWith("fe9") ||
    normalized.startsWith("fea") ||
    normalized.startsWith("feb")
  );
}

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
    (ipVersion === 4 && isBlockedIpv4(host)) ||
    (ipVersion === 6 && isBlockedIpv6(host))
  ) {
    throw new Error("Private destinations are not allowed");
  }

  url.hash = "";
  return url.toString();
}
