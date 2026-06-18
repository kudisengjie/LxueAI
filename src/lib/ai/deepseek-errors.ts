export type DeepSeekErrorCode =
  | "auth_error"
  | "quota_error"
  | "rate_limited"
  | "provider_timeout"
  | "empty_response"
  | "provider_unavailable"
  | "invalid_tool_call";

type ErrorLike = {
  name?: unknown;
  message?: unknown;
  status?: unknown;
  statusCode?: unknown;
  response?: {
    status?: unknown;
  };
};

const timeoutPattern = /\b(?:timed?\s*out|timeout)\b/i;
const emptyResponsePattern = /\bempty\s+(?:provider\s+)?response\b/i;
const toolErrorPattern =
  /\b(?:tool(?:_calls?)?|function(?:_calls?)?|invalid_tool_call)\b/i;

function getStatus(error: ErrorLike): number | undefined {
  const status = error.status ?? error.statusCode ?? error.response?.status;
  return typeof status === "number" ? status : undefined;
}

function getMessage(error: ErrorLike): string {
  return typeof error.message === "string" ? error.message : "";
}

export function classifyDeepSeekError(error: unknown): DeepSeekErrorCode {
  if (!error || typeof error !== "object") {
    return "provider_unavailable";
  }

  const errorLike = error as ErrorLike;
  const status = getStatus(errorLike);
  const message = getMessage(errorLike);

  if (errorLike.name === "AbortError" || timeoutPattern.test(message)) {
    return "provider_timeout";
  }

  if (emptyResponsePattern.test(message)) {
    return "empty_response";
  }

  if (status === 400 && toolErrorPattern.test(message)) {
    return "invalid_tool_call";
  }

  if (status === 401 || status === 403) {
    return "auth_error";
  }

  if (status === 402) {
    return "quota_error";
  }

  if (status === 429) {
    return "rate_limited";
  }

  if (typeof status === "number" && status >= 500) {
    return "provider_unavailable";
  }

  return "provider_unavailable";
}

export function shouldRetryDeepSeekError(
  error: DeepSeekErrorCode | unknown,
): boolean {
  const code =
    typeof error === "string"
      ? (error as DeepSeekErrorCode)
      : classifyDeepSeekError(error);

  return (
    code === "rate_limited" ||
    code === "provider_timeout" ||
    code === "provider_unavailable"
  );
}
