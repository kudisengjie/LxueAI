export const deepSeekModes = ["fast", "thinking"] as const;

export type DeepSeekMode = (typeof deepSeekModes)[number];

export function buildDeepSeekModeConfig(
  mode: DeepSeekMode,
  userId: string,
) {
  if (mode === "fast") {
    return {
      model: "deepseek-v4-flash",
      temperature: 0.3,
      requestBody: {
        thinking: { type: "disabled" as const },
        user_id: userId,
      },
    };
  }

  return {
    model: "deepseek-v4-pro",
    requestBody: {
      thinking: { type: "enabled" as const },
      reasoning_effort: "high" as const,
      user_id: userId,
    },
  };
}
