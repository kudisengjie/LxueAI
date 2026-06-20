import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

const NONCE_BYTES = 12;
const AUTH_TAG_BYTES = 16;
const MIN_CREDENTIAL_CHARACTERS = 8;
const MAX_CREDENTIAL_CHARACTERS = 16_384;
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/;
const DECRYPTION_ERROR = "Unable to decrypt credential.";

export interface EncryptedCredential {
  encryptedSecret: string;
  encryptionNonce: string;
  encryptionTag: string;
  encryptionVersion: number;
  secretFingerprint: string;
  secretLast4: string;
}

function assertKey(key: Buffer) {
  if (key.length !== 32) {
    throw new Error("Credential encryption key must be 32 bytes.");
  }
}

function assertVersion(version: number) {
  if (!Number.isInteger(version) || version < 1) {
    throw new Error(
      "Credential encryption version must be a positive integer.",
    );
  }
}

function normalizeCredential(secret: string) {
  const normalized = secret.trim();
  const characters = [...normalized];

  if (
    characters.length < MIN_CREDENTIAL_CHARACTERS ||
    characters.length > MAX_CREDENTIAL_CHARACTERS
  ) {
    throw new Error(
      `Credential must be between ${MIN_CREDENTIAL_CHARACTERS} and ${MAX_CREDENTIAL_CHARACTERS} characters.`,
    );
  }
  if (CONTROL_CHARACTER_PATTERN.test(normalized)) {
    throw new Error("Credential cannot contain control characters.");
  }

  return { normalized, characters };
}

function aadForVersion(version: number) {
  return Buffer.from(`lxueai-provider-credential:v${version}`, "utf8");
}

function decodeCanonicalBase64(value: string, byteLength?: number) {
  if (
    value.length === 0 ||
    value.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(value)
  ) {
    throw new Error(DECRYPTION_ERROR);
  }

  const decoded = Buffer.from(value, "base64");
  if (
    decoded.toString("base64") !== value ||
    (byteLength !== undefined && decoded.length !== byteLength)
  ) {
    throw new Error(DECRYPTION_ERROR);
  }
  return decoded;
}

export function encryptCredential(
  secret: string,
  input: { key: Buffer; version: number },
): EncryptedCredential {
  assertKey(input.key);
  assertVersion(input.version);
  const { normalized, characters } = normalizeCredential(secret);
  const nonce = randomBytes(NONCE_BYTES);
  const cipher = createCipheriv("aes-256-gcm", input.key, nonce, {
    authTagLength: AUTH_TAG_BYTES,
  });
  cipher.setAAD(aadForVersion(input.version));
  const encrypted = Buffer.concat([
    cipher.update(normalized, "utf8"),
    cipher.final(),
  ]);

  return {
    encryptedSecret: encrypted.toString("base64"),
    encryptionNonce: nonce.toString("base64"),
    encryptionTag: cipher.getAuthTag().toString("base64"),
    encryptionVersion: input.version,
    secretFingerprint: createHash("sha256")
      .update(normalized, "utf8")
      .digest("hex"),
    secretLast4: characters.slice(-4).join(""),
  };
}

export function decryptCredential(
  encrypted: EncryptedCredential,
  input: { key: Buffer; version?: number },
) {
  assertKey(input.key);
  if (
    !Number.isInteger(encrypted.encryptionVersion) ||
    encrypted.encryptionVersion < 1 ||
    (input.version !== undefined &&
      input.version !== encrypted.encryptionVersion)
  ) {
    throw new Error("Unsupported credential encryption version.");
  }

  try {
    const nonce = decodeCanonicalBase64(
      encrypted.encryptionNonce,
      NONCE_BYTES,
    );
    const tag = decodeCanonicalBase64(
      encrypted.encryptionTag,
      AUTH_TAG_BYTES,
    );
    const ciphertext = decodeCanonicalBase64(encrypted.encryptedSecret);
    const decipher = createDecipheriv(
      "aes-256-gcm",
      input.key,
      nonce,
      { authTagLength: AUTH_TAG_BYTES },
    );
    decipher.setAAD(aadForVersion(encrypted.encryptionVersion));
    decipher.setAuthTag(tag);
    return Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw new Error(DECRYPTION_ERROR);
  }
}

export function maskCredential(secret: string) {
  const characters = [...secret.trim()];
  if (characters.length === 0) {
    return "";
  }

  const prefixLength = Math.min(
    3,
    Math.max(0, characters.length - 5),
  );
  const suffixLength = Math.min(
    4,
    characters.length - prefixLength - 1,
  );
  const maskedLength =
    characters.length - prefixLength - suffixLength;

  return [
    ...characters.slice(0, prefixLength),
    ..."•".repeat(maskedLength),
    ...(suffixLength > 0 ? characters.slice(-suffixLength) : []),
  ].join("");
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function redactSecrets(
  value: string,
  secrets: readonly string[] = [],
) {
  let redacted = value;

  for (const secret of [...secrets]
    .filter(Boolean)
    .sort((left, right) => right.length - left.length)) {
    redacted = redacted.replace(
      new RegExp(escapeRegExp(secret), "g"),
      "[REDACTED]",
    );
  }

  return redacted
    .replace(
      /(["'](?:apiKey|api_key|authorization|token|secret)["']\s*:\s*["'])[^"'\r\n]*(["'])/gi,
      "$1[REDACTED]$2",
    )
    .replace(
      /(\bAuthorization\s*[:=]\s*)(?:Bearer\s+)?[^\r\n,]+/gi,
      "$1[REDACTED]",
    )
    .replace(
      /(\b(?:X-API-Key|api-key)\s*[:=]\s*)[^\s,;"'\r\n]+/gi,
      "$1[REDACTED]",
    )
    .replace(/\bBearer\s+[^\s,;"']+/gi, "Bearer [REDACTED]")
    .replace(
      /([?&](?:api_key|apikey|key|token|access_token)=)[^&#\s]*/gi,
      "$1[REDACTED]",
    );
}
