import type {
  ProviderErrorCode,
} from "./types";

const transientProviderErrors = new Set<ProviderErrorCode>([
  "rate_limited",
  "provider_timeout",
  "provider_unavailable",
]);

export class ProviderError extends Error {
  constructor(
    readonly code: ProviderErrorCode,
    message: string = code,
    readonly status?: number,
    cause?: unknown,
  ) {
    super(message, { cause });
    this.name = "ProviderError";
  }
}

export function shouldRetryProviderError(
  error: ProviderError,
  retries: number,
) {
  return retries < 1 && transientProviderErrors.has(error.code);
}
