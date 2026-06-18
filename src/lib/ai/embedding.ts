export interface EmbeddingClientOptions {
  apiKey: string;
  baseURL: string;
  model: string;
  dimensions: number;
  fetch?: typeof fetch;
}

export interface EmbeddingClient {
  dimensions: number;
  embedMany(values: string[]): Promise<number[][]>;
}

interface EmbeddingResponse {
  data?: Array<{ embedding?: number[] }>;
  error?: { message?: string };
}

export function createEmbeddingClient(options: EmbeddingClientOptions): EmbeddingClient {
  const requestFetch = options.fetch ?? fetch;
  const baseURL = options.baseURL.replace(/\/+$/, "");

  return {
    dimensions: options.dimensions,
    async embedMany(values: string[]) {
      if (values.length === 0) {
        return [];
      }

      const response = await requestFetch(`${baseURL}/embeddings`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${options.apiKey}`,
        },
        body: JSON.stringify({
          model: options.model,
          input: values,
          dimensions: options.dimensions,
        }),
      });

      const body = (await response.json()) as EmbeddingResponse;
      if (!response.ok) {
        throw new Error(body.error?.message ?? `Embedding request failed with ${response.status}`);
      }

      const embeddings = body.data?.map((item) => item.embedding ?? []) ?? [];
      if (embeddings.some((embedding) => embedding.length !== options.dimensions)) {
        throw new Error(`Embedding response did not match ${options.dimensions} dimensions`);
      }

      return embeddings;
    },
  };
}

export function createEmbeddingClientFromEnv() {
  const apiKey = process.env.EMBEDDING_API_KEY;
  const baseURL = process.env.EMBEDDING_BASE_URL;
  const model = process.env.EMBEDDING_MODEL ?? "bge-m3";
  const dimensions = Number(process.env.EMBEDDING_DIMENSIONS ?? "1024");

  if (!apiKey || !baseURL) {
    throw new Error("Missing EMBEDDING_API_KEY or EMBEDDING_BASE_URL");
  }

  return createEmbeddingClient({ apiKey, baseURL, model, dimensions });
}
