import { describe, expect, it } from "vitest";
import { checkQuota, getDefaultQuota, summarizeUsage } from "./quota";

describe("quota", () => {
  it("allows usage below message and storage limits", () => {
    const quota = getDefaultQuota();

    const result = checkQuota({
      quota,
      usage: { messagesToday: 4, storageBytes: 1024 },
      requestedMessages: 1,
      requestedStorageBytes: 0,
    });

    expect(result.allowed).toBe(true);
    expect(result.remainingMessages).toBe(quota.dailyMessages - 5);
  });

  it("blocks when daily messages or storage exceed limits", () => {
    const quota = { dailyMessages: 2, storageBytes: 10, maxFileBytes: 5 };

    expect(
      checkQuota({
        quota,
        usage: { messagesToday: 2, storageBytes: 0 },
        requestedMessages: 1,
        requestedStorageBytes: 0,
      }).reason,
    ).toBe("daily-message-limit");

    expect(
      checkQuota({
        quota,
        usage: { messagesToday: 0, storageBytes: 8 },
        requestedMessages: 0,
        requestedStorageBytes: 3,
      }).reason,
    ).toBe("storage-limit");
  });

  it("summarizes remaining quota without negative numbers", () => {
    expect(
      summarizeUsage({
        quota: { dailyMessages: 1, storageBytes: 10, maxFileBytes: 5 },
        usage: { messagesToday: 5, storageBytes: 20 },
      }),
    ).toMatchObject({ remainingMessages: 0, remainingStorageBytes: 0 });
  });
});
