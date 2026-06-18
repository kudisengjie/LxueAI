import { z } from "zod";

import type { SupportedImageMimeType } from "./image-validation";

export const visualAnalysisSchema = z.object({
  description: z.string().min(1),
  ocrText: z.string().default(""),
  objects: z.array(z.string()).default([]),
  uncertainties: z.array(z.string()).default([]),
});

export type VisualAnalysis = z.infer<typeof visualAnalysisSchema>;

export interface VisionClient {
  analyze(input: {
    mimeType: SupportedImageMimeType;
    base64: string;
  }): Promise<VisualAnalysis>;
}

type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

interface VisionResponse {
  choices?: Array<{
    message?: {
      content?: unknown;
    };
  }>;
}

function stripJsonFence(value: string) {
  return value
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
}

export function createVisionClient(input: {
  apiKey: string;
  baseURL: string;
  model: string;
  fetch?: FetchLike;
}): VisionClient {
  const requestFetch = input.fetch ?? fetch;
  const baseURL = input.baseURL.replace(/\/+$/, "");

  return {
    async analyze(image) {
      const response = await requestFetch(`${baseURL}/chat/completions`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${input.apiKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: input.model,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: "Analyze this image. Return JSON with description, ocrText, objects, and uncertainties.",
                },
                {
                  type: "image_url",
                  image_url: {
                    url: `data:${image.mimeType};base64,${image.base64}`,
                  },
                },
              ],
            },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error(
          `Vision request failed with ${response.status} ${response.statusText}`.trim(),
        );
      }

      const payload = (await response.json()) as VisionResponse;
      const content = payload.choices?.[0]?.message?.content;

      if (typeof content !== "string" || content.trim().length === 0) {
        throw new Error("Vision provider returned an empty response");
      }

      let parsed: unknown;

      try {
        parsed = JSON.parse(stripJsonFence(content));
      } catch {
        throw new Error("Vision provider returned invalid JSON");
      }

      const result = visualAnalysisSchema.safeParse(parsed);

      if (!result.success) {
        throw new Error("Vision provider returned invalid structured output");
      }

      return result.data;
    },
  };
}

export function createVisionClientFromEnv() {
  const baseURL = process.env.VISION_BASE_URL;
  const apiKey = process.env.VISION_API_KEY;
  const model = process.env.VISION_MODEL;

  if (!baseURL || !apiKey || !model) {
    throw new Error("Vision provider is not configured");
  }

  return createVisionClient({ baseURL, apiKey, model });
}

export function isVisionConfigured() {
  return Boolean(
    process.env.VISION_BASE_URL &&
      process.env.VISION_API_KEY &&
      process.env.VISION_MODEL,
  );
}

export function getVisionMaxImages() {
  const configured = Number(process.env.VISION_MAX_IMAGES ?? 4);

  return Number.isInteger(configured) && configured > 0
    ? Math.min(configured, 4)
    : 4;
}
