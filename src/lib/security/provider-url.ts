import "server-only";

import { lookup as nodeLookup } from "node:dns/promises";
import { isIP } from "node:net";

const MAX_REDIRECTS = 2;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 15_000;
const blockedHostnames = new Set([
  "localhost",
  "localhost.localdomain",
  "0.0.0.0",
  "::",
  "::1",
]);

export type ProviderLookup = (
  hostname: string,
  options: { all: true; verbatim: true },
) => Promise<Array<{ address: string; family: number }>>;

interface ProviderUrlDependencies {
  fetch?: typeof fetch;
  lookup?: ProviderLookup;
  allowDocumentationRangeForTest?: boolean;
}

function parseIpv4(address: string) {
  if (isIP(address) !== 4) {
    return null;
  }
  return address.split(".").map(Number);
}

function ipv4InRange(
  octets: number[],
  first: number,
  secondMin = 0,
  secondMax = 255,
) {
  return (
    octets[0] === first &&
    octets[1] >= secondMin &&
    octets[1] <= secondMax
  );
}

function isDocumentationIpv4(octets: number[]) {
  return (
    (octets[0] === 192 &&
      octets[1] === 0 &&
      octets[2] === 2) ||
    (octets[0] === 198 &&
      octets[1] === 51 &&
      octets[2] === 100) ||
    (octets[0] === 203 &&
      octets[1] === 0 &&
      octets[2] === 113)
  );
}

function isPublicIpv4(
  address: string,
  allowDocumentationRangeForTest = false,
) {
  const octets = parseIpv4(address);
  if (!octets) {
    return false;
  }
  if (
    (!allowDocumentationRangeForTest &&
      isDocumentationIpv4(octets)) ||
    ipv4InRange(octets, 0) ||
    ipv4InRange(octets, 10) ||
    ipv4InRange(octets, 127) ||
    ipv4InRange(octets, 100, 64, 127) ||
    (octets[0] === 169 && octets[1] === 254) ||
    ipv4InRange(octets, 172, 16, 31) ||
    (octets[0] === 192 && octets[1] === 168) ||
    (octets[0] === 198 &&
      (octets[1] === 18 || octets[1] === 19)) ||
    octets[0] >= 224
  ) {
    return false;
  }
  return true;
}

function ipv6ToBigInt(address: string) {
  let normalized = address
    .replace(/^\[|\]$/g, "")
    .split("%", 1)[0]
    .toLowerCase();

  if (normalized.includes(".")) {
    const lastColon = normalized.lastIndexOf(":");
    const ipv4 = parseIpv4(normalized.slice(lastColon + 1));
    if (!ipv4) {
      return null;
    }
    const firstGroup = (ipv4[0] << 8) | ipv4[1];
    const secondGroup = (ipv4[2] << 8) | ipv4[3];
    normalized = `${normalized.slice(0, lastColon)}:${firstGroup.toString(
      16,
    )}:${secondGroup.toString(16)}`;
  }

  const halves = normalized.split("::");
  if (halves.length > 2) {
    return null;
  }
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves[1] ? halves[1].split(":") : [];
  const missing = 8 - left.length - right.length;
  if (
    missing < 0 ||
    (halves.length === 1 && missing !== 0) ||
    [...left, ...right].some(
      (group) => !/^[a-f0-9]{1,4}$/.test(group),
    )
  ) {
    return null;
  }
  const groups = [
    ...left,
    ...Array.from({ length: missing }, () => "0"),
    ...right,
  ];
  return groups.reduce(
    (value, group) => (value << 16n) | BigInt(`0x${group}`),
    0n,
  );
}

function ipv6InRange(
  address: bigint,
  prefix: bigint,
  prefixLength: number,
) {
  const shift = BigInt(128 - prefixLength);
  return address >> shift === prefix >> shift;
}

function isPublicIpv6(
  address: string,
  allowDocumentationRangeForTest = false,
) {
  const value = ipv6ToBigInt(address);
  if (value === null) {
    return false;
  }

  const ipv4MappedPrefix = 0xffffn << 32n;
  if (ipv6InRange(value, ipv4MappedPrefix, 96)) {
    const ipv4 = [
      Number((value >> 24n) & 255n),
      Number((value >> 16n) & 255n),
      Number((value >> 8n) & 255n),
      Number(value & 255n),
    ].join(".");
    return isPublicIpv4(ipv4, allowDocumentationRangeForTest);
  }

  const blockedRanges: Array<[bigint, number]> = [
    [0n, 128],
    [1n, 128],
    [0n, 96],
    [ipv6ToBigInt("64:ff9b::")!, 96],
    [ipv6ToBigInt("64:ff9b:1::")!, 48],
    [ipv6ToBigInt("100::")!, 64],
    [ipv6ToBigInt("2001::")!, 32],
    [ipv6ToBigInt("2001:2::")!, 48],
    [ipv6ToBigInt("2001:10::")!, 28],
    [ipv6ToBigInt("2002::")!, 16],
    [ipv6ToBigInt("fc00::")!, 7],
    [ipv6ToBigInt("fe80::")!, 10],
    [ipv6ToBigInt("ff00::")!, 8],
  ];
  if (
    blockedRanges.some(([prefix, length]) =>
      ipv6InRange(value, prefix, length),
    )
  ) {
    return false;
  }

  const documentationPrefix = ipv6ToBigInt("2001:db8::")!;
  if (
    !allowDocumentationRangeForTest &&
    ipv6InRange(value, documentationPrefix, 32)
  ) {
    return false;
  }
  return true;
}

export function isPublicAddress(
  address: string,
  allowDocumentationRangeForTest = false,
) {
  const version = isIP(address.replace(/^\[|\]$/g, ""));
  if (version === 4) {
    return isPublicIpv4(
      address,
      allowDocumentationRangeForTest,
    );
  }
  if (version === 6) {
    return isPublicIpv6(
      address,
      allowDocumentationRangeForTest,
    );
  }
  return false;
}

export function assertPublicAddress(
  address: string,
  allowDocumentationRangeForTest = false,
) {
  if (!isPublicAddress(address, allowDocumentationRangeForTest)) {
    throw new Error("Provider hostname must resolve only to public addresses.");
  }
}

function normalizeHostname(hostname: string) {
  return hostname
    .replace(/^\[|\]$/g, "")
    .replace(/\.$/, "")
    .toLowerCase();
}

export async function validateProviderBaseUrl(
  value: string,
  options: {
    lookup?: ProviderLookup;
    allowDocumentationRangeForTest?: boolean;
  } = {},
) {
  const url = new URL(value);
  if (url.protocol !== "https:") {
    throw new Error("Provider URL must use HTTPS.");
  }
  if (url.username || url.password) {
    throw new Error("Provider URL cannot contain credentials.");
  }
  if (url.hash || url.search) {
    throw new Error(
      "Provider base URL cannot contain query or fragment.",
    );
  }

  const hostname = normalizeHostname(url.hostname);
  if (
    blockedHostnames.has(hostname) ||
    hostname.endsWith(".localhost")
  ) {
    throw new Error(
      "Provider hostname must resolve only to public addresses.",
    );
  }

  const directIp = isIP(hostname);
  const answers = directIp
    ? [{ address: hostname, family: directIp }]
    : await (options.lookup ?? (nodeLookup as ProviderLookup))(
        hostname,
        { all: true, verbatim: true },
      );
  if (answers.length === 0) {
    throw new Error("Provider hostname did not resolve.");
  }
  for (const answer of answers) {
    assertPublicAddress(
      answer.address,
      options.allowDocumentationRangeForTest,
    );
  }

  url.hostname = hostname;
  url.pathname = url.pathname.replace(/\/+$/, "") || "/";
  return url.toString().replace(/\/$/, "");
}

function isRedirect(status: number) {
  return [301, 302, 303, 307, 308].includes(status);
}

async function readBoundedResponse(response: Response) {
  const contentLength = Number(
    response.headers.get("content-length"),
  );
  if (
    Number.isFinite(contentLength) &&
    contentLength > MAX_RESPONSE_BYTES
  ) {
    throw new Error("Provider response body is too large.");
  }
  if (!response.body) {
    throw new Error("Provider returned an empty response.");
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    total += value.byteLength;
    if (total > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new Error("Provider response body is too large.");
    }
    chunks.push(value);
  }

  const body = Buffer.concat(chunks).toString("utf8");
  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new Error("Provider returned invalid JSON.");
  }
}

export async function fetchProviderJson(
  value: string,
  init: RequestInit,
  dependencies: ProviderUrlDependencies = {},
): Promise<unknown> {
  const fetchImplementation = dependencies.fetch ?? fetch;
  let currentUrl = await validateProviderBaseUrl(value, dependencies);
  const initialOrigin = new URL(currentUrl).origin;

  for (let redirectCount = 0; ; redirectCount += 1) {
    const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
    const signal = init.signal
      ? AbortSignal.any([init.signal, timeoutSignal])
      : timeoutSignal;
    const response = await fetchImplementation(currentUrl, {
      ...init,
      redirect: "manual",
      signal,
    });

    if (isRedirect(response.status)) {
      if (redirectCount >= MAX_REDIRECTS) {
        throw new Error("Provider redirect limit exceeded.");
      }
      const location = response.headers.get("location");
      if (!location) {
        throw new Error("Provider redirect is missing a location.");
      }
      const nextUrl = new URL(location, currentUrl);
      if (nextUrl.origin !== initialOrigin) {
        throw new Error(
          "Provider cross-origin redirects are not allowed.",
        );
      }
      currentUrl = await validateProviderBaseUrl(
        nextUrl.toString(),
        dependencies,
      );
      continue;
    }

    if (!response.ok) {
      throw new Error(`Provider request failed with status ${response.status}.`);
    }
    return readBoundedResponse(response);
  }
}
