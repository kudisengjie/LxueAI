import type { UIMessage } from "ai";
import { z } from "zod";

import { deepSeekModes } from "@/lib/ai/deepseek-mode";

export const chatRequestSchema = z
  .object({
    messages: z.array(z.custom<UIMessage>()).min(1).max(100),
    sessionId: z.string().uuid(),
    providerModelId: z.string().trim().min(1).max(160).optional(),
    mode: z.enum(deepSeekModes).default("fast"),
    attachmentIds: z.array(z.string().uuid()).max(4).default([]),
    useKnowledge: z.boolean().default(true),
    useWeb: z.boolean().default(false),
  })
  .strict();
