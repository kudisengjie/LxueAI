export interface UserQuota {
  dailyMessages: number;
  storageBytes: number;
  maxFileBytes: number;
}

export interface UsageSnapshot {
  messagesToday: number;
  storageBytes: number;
}

export interface QuotaCheckInput {
  quota: UserQuota;
  usage: UsageSnapshot;
  requestedMessages: number;
  requestedStorageBytes: number;
}

export type QuotaBlockReason = "daily-message-limit" | "storage-limit" | "file-size-limit";

export interface QuotaCheckResult {
  allowed: boolean;
  reason?: QuotaBlockReason;
  remainingMessages: number;
  remainingStorageBytes: number;
}

export function getDefaultQuota(): UserQuota {
  return {
    dailyMessages: 80,
    storageBytes: 50 * 1024 * 1024,
    maxFileBytes: 8 * 1024 * 1024,
  };
}

export const DEFAULT_USER_QUOTA = getDefaultQuota();

export function getRemainingMessages(quota: UserQuota, messagesToday: number) {
  return Math.max(0, quota.dailyMessages - messagesToday);
}

export function isQuotaExceeded(quota: UserQuota, messagesToday: number) {
  return messagesToday >= quota.dailyMessages;
}

export function summarizeUsage(input: { quota: UserQuota; usage: UsageSnapshot }) {
  return {
    remainingMessages: Math.max(0, input.quota.dailyMessages - input.usage.messagesToday),
    remainingStorageBytes: Math.max(0, input.quota.storageBytes - input.usage.storageBytes),
    maxFileBytes: input.quota.maxFileBytes,
  };
}

export function checkQuota(input: QuotaCheckInput): QuotaCheckResult {
  const summary = summarizeUsage(input);
  const remainingMessages = Math.max(0, summary.remainingMessages - input.requestedMessages);
  const remainingStorageBytes = Math.max(0, summary.remainingStorageBytes - input.requestedStorageBytes);

  if (input.requestedStorageBytes > input.quota.maxFileBytes) {
    return {
      allowed: false,
      reason: "file-size-limit",
      remainingMessages: summary.remainingMessages,
      remainingStorageBytes: summary.remainingStorageBytes,
    };
  }

  if (input.usage.messagesToday + input.requestedMessages > input.quota.dailyMessages) {
    return {
      allowed: false,
      reason: "daily-message-limit",
      remainingMessages: summary.remainingMessages,
      remainingStorageBytes: summary.remainingStorageBytes,
    };
  }

  if (input.usage.storageBytes + input.requestedStorageBytes > input.quota.storageBytes) {
    return {
      allowed: false,
      reason: "storage-limit",
      remainingMessages: summary.remainingMessages,
      remainingStorageBytes: summary.remainingStorageBytes,
    };
  }

  return {
    allowed: true,
    remainingMessages,
    remainingStorageBytes,
  };
}
