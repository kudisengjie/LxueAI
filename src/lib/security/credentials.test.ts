import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  decryptCredential,
  encryptCredential,
  maskCredential,
  redactSecrets,
} from "./credentials";

const key = Buffer.alloc(32, 7);
const otherKey = Buffer.alloc(32, 8);

function mutateBase64(value: string) {
  const bytes = Buffer.from(value, "base64");
  bytes[0] ^= 1;
  return bytes.toString("base64");
}

describe("provider credential security", () => {
  it("round-trips AES-GCM ciphertext without storing plaintext", () => {
    const encrypted = encryptCredential(" sk-secret-7X2A ", {
      key,
      version: 1,
    });

    expect(encrypted.encryptedSecret).not.toContain("sk-secret");
    expect(encrypted.encryptionVersion).toBe(1);
    expect(encrypted.secretFingerprint).toMatch(/^[a-f0-9]{64}$/);
    expect(encrypted.secretLast4).toBe("7X2A");
    expect(
      decryptCredential(encrypted, { key, version: 1 }),
    ).toBe("sk-secret-7X2A");
  });

  it("uses randomized ciphertext while keeping display metadata stable", () => {
    const first = encryptCredential("sk-secret-7X2A", {
      key,
      version: 1,
    });
    const second = encryptCredential("sk-secret-7X2A", {
      key,
      version: 1,
    });

    expect(first.encryptionNonce).not.toBe(second.encryptionNonce);
    expect(first.encryptedSecret).not.toBe(second.encryptedSecret);
    expect(first.secretFingerprint).toBe(second.secretFingerprint);
    expect(first.secretLast4).toBe(second.secretLast4);
  });

  it.each([
    ["a wrong key", (encrypted: ReturnType<typeof encryptCredential>) => ({
      encrypted,
      decryptKey: otherKey,
    })],
    ["mutated ciphertext", (encrypted: ReturnType<typeof encryptCredential>) => ({
      encrypted: {
        ...encrypted,
        encryptedSecret: mutateBase64(encrypted.encryptedSecret),
      },
      decryptKey: key,
    })],
    ["mutated nonce", (encrypted: ReturnType<typeof encryptCredential>) => ({
      encrypted: {
        ...encrypted,
        encryptionNonce: mutateBase64(encrypted.encryptionNonce),
      },
      decryptKey: key,
    })],
    ["mutated tag", (encrypted: ReturnType<typeof encryptCredential>) => ({
      encrypted: {
        ...encrypted,
        encryptionTag: mutateBase64(encrypted.encryptionTag),
      },
      decryptKey: key,
    })],
  ])("fails generically for %s", (_, alter) => {
    const original = encryptCredential("sk-secret-7X2A", {
      key,
      version: 1,
    });
    const { encrypted, decryptKey } = alter(original);

    expect(() =>
      decryptCredential(encrypted, { key: decryptKey, version: 1 }),
    ).toThrow("Unable to decrypt credential.");
  });

  it("rejects malformed base64 and truncated authentication tags", () => {
    const encrypted = encryptCredential("sk-secret-7X2A", {
      key,
      version: 1,
    });

    expect(() =>
      decryptCredential(
        { ...encrypted, encryptedSecret: `${encrypted.encryptedSecret}!!!!` },
        { key, version: 1 },
      ),
    ).toThrow("Unable to decrypt credential.");

    expect(() =>
      decryptCredential(
        {
          ...encrypted,
          encryptionTag: Buffer.alloc(4).toString("base64"),
        },
        { key, version: 1 },
      ),
    ).toThrow("Unable to decrypt credential.");
  });

  it("rejects unsupported and mismatched encryption versions", () => {
    const encrypted = encryptCredential("sk-secret-7X2A", {
      key,
      version: 1,
    });

    expect(() =>
      decryptCredential(
        { ...encrypted, encryptionVersion: 0 },
        { key, version: 1 },
      ),
    ).toThrow("Unsupported credential encryption version.");

    expect(() =>
      decryptCredential(encrypted, { key, version: 2 }),
    ).toThrow("Unsupported credential encryption version.");
  });

  it("validates keys, versions, length, and control characters", () => {
    expect(() =>
      encryptCredential("short", { key, version: 1 }),
    ).toThrow("Credential must be between 8 and 16384 characters.");
    expect(() =>
      encryptCredential("a".repeat(16_385), { key, version: 1 }),
    ).toThrow("Credential must be between 8 and 16384 characters.");
    expect(() =>
      encryptCredential("sk-secret\n7X2A", { key, version: 1 }),
    ).toThrow("Credential cannot contain control characters.");
    expect(() =>
      encryptCredential("\nsk-secret-7X2A", { key, version: 1 }),
    ).toThrow("Credential cannot contain control characters.");
    expect(() =>
      encryptCredential("sk-secret-7X2A", {
        key: Buffer.alloc(31),
        version: 1,
      }),
    ).toThrow("Credential encryption key must be 32 bytes.");
    expect(() =>
      encryptCredential("sk-secret-7X2A", { key, version: 0 }),
    ).toThrow("Credential encryption version must be a positive integer.");
  });

  it("masks a credential without returning the plaintext", () => {
    const masked = maskCredential("sk-secret-7X2A");

    expect(masked).toBe("sk-•••••••7X2A");
    expect(masked).not.toContain("secret");
    expect(masked).not.toBe("sk-secret-7X2A");
    expect(maskCredential("tiny")).toBe("•iny");
    expect(maskCredential("x")).toBe("•");
  });

  it("redacts common authorization, header, JSON, and query formats", () => {
    const input = [
      "Authorization: Bearer sk-secret-7X2A",
      "authorization: Basic abc123",
      "X-API-Key: provider-secret",
      "api-key=provider-secret-2",
      '{"apiKey":"json-secret","api_key":"json-secret-2","token":"json-token","secret":"json-secret-3"}',
      "https://example.com/v1?api_key=query-secret&access_token=query-token&safe=yes",
    ].join("\n");

    const redacted = redactSecrets(input);

    for (const secret of [
      "sk-secret-7X2A",
      "abc123",
      "provider-secret",
      "provider-secret-2",
      "json-secret",
      "json-secret-2",
      "json-token",
      "json-secret-3",
      "query-secret",
      "query-token",
    ]) {
      expect(redacted).not.toContain(secret);
    }
    expect(redacted).toContain("safe=yes");
    expect(redacted).toContain("[REDACTED]");
  });

  it("redacts explicitly supplied arbitrary provider secrets and never throws", () => {
    expect(
      redactSecrets("prefix unusual$provider.token/42 suffix", [
        "unusual$provider.token/42",
      ]),
    ).toBe("prefix [REDACTED] suffix");
    expect(() => redactSecrets("plain harmless text")).not.toThrow();
  });
});
