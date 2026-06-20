import { afterEach, describe, expect, it } from "vitest";

import { requireCredentialEncryptionEnv } from "./env";

const originalMasterKey = process.env.MODEL_CREDENTIALS_MASTER_KEY;
const originalKeyVersion = process.env.MODEL_CREDENTIALS_KEY_VERSION;

afterEach(() => {
  if (originalMasterKey === undefined) {
    delete process.env.MODEL_CREDENTIALS_MASTER_KEY;
  } else {
    process.env.MODEL_CREDENTIALS_MASTER_KEY = originalMasterKey;
  }

  if (originalKeyVersion === undefined) {
    delete process.env.MODEL_CREDENTIALS_KEY_VERSION;
  } else {
    process.env.MODEL_CREDENTIALS_KEY_VERSION = originalKeyVersion;
  }
});

describe("requireCredentialEncryptionEnv", () => {
  it("decodes a 32-byte key and defaults the key version to 1", () => {
    const expectedKey = Buffer.alloc(32, 7);
    process.env.MODEL_CREDENTIALS_MASTER_KEY =
      expectedKey.toString("base64");
    delete process.env.MODEL_CREDENTIALS_KEY_VERSION;

    const result = requireCredentialEncryptionEnv();

    expect(result.key).toEqual(expectedKey);
    expect(result.version).toBe(1);
  });

  it("accepts a positive integer key version", () => {
    process.env.MODEL_CREDENTIALS_MASTER_KEY =
      Buffer.alloc(32).toString("base64");
    process.env.MODEL_CREDENTIALS_KEY_VERSION = "3";

    expect(requireCredentialEncryptionEnv().version).toBe(3);
  });

  it.each(["0", "-1", "1.5", "not-a-number", ""])(
    "rejects invalid key version %j",
    (version) => {
      process.env.MODEL_CREDENTIALS_MASTER_KEY =
        Buffer.alloc(32).toString("base64");
      process.env.MODEL_CREDENTIALS_KEY_VERSION = version;

      expect(() => requireCredentialEncryptionEnv()).toThrow(
        "Missing or invalid credential encryption environment.",
      );
    },
  );

  it("rejects malformed base64 even when Node can decode it to 32 bytes", () => {
    process.env.MODEL_CREDENTIALS_MASTER_KEY = `${Buffer.alloc(32).toString(
      "base64",
    )}!!!!`;

    expect(() => requireCredentialEncryptionEnv()).toThrow(
      "MODEL_CREDENTIALS_MASTER_KEY must be valid base64.",
    );
  });

  it("rejects a key that does not decode to exactly 32 bytes", () => {
    process.env.MODEL_CREDENTIALS_MASTER_KEY =
      Buffer.alloc(31).toString("base64");

    expect(() => requireCredentialEncryptionEnv()).toThrow(
      "MODEL_CREDENTIALS_MASTER_KEY must decode to 32 bytes.",
    );
  });
});
