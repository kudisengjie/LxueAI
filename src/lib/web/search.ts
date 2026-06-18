import { normalizePublicHttpUrl } from "./url-safety";

export interface WebSource {
  id: string;
  title: string;
  url: string;
  snippet: string;
  publishedAt?: string;
  fetchedAt: string;
  score: number;
}

export interface WebSearchInput {
  query: string;
  recencyDays?: number;
  maxResults: number;
}

export interface WebSearchClient {
  search(input: WebSearchInput): Promise<WebSource[]>;
}

interface TavilyResult {
  title?: unknown;
  url?: unknown;
  content?: unknown;
  published_date?: unknown;
}

interface TavilyResponse {
  results?: unknown;
}

type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

function tokenize(value: string) {
  return new Set(value.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
}

function scoreSource(query: string, title: string, snippet: string) {
  const queryTokens = tokenize(query);

  if (queryTokens.size === 0) {
    return 0;
  }

  const sourceTokens = tokenize(`${title} ${snippet}`);
  let matches = 0;

  for (const token of queryTokens) {
    if (sourceTokens.has(token)) {
      matches += 1;
    }
  }

  return matches / queryTokens.size;
}

function parseResults(value: TavilyResponse): TavilyResult[] {
  return Array.isArray(value.results)
    ? value.results.filter(
        (result): result is TavilyResult =>
          typeof result === "object" && result !== null,
      )
    : [];
}

export function createTavilySearchClient(
  input: {
    apiKey: string;
    baseURL?: string;
    fetch?: FetchLike;
  },
): WebSearchClient {
  const requestFetch = input.fetch ?? fetch;
  const baseURL = (input.baseURL ?? "https://api.tavily.com").replace(
    /\/+$/,
    "",
  );

  return {
    async search(searchInput) {
      const response = await requestFetch(`${baseURL}/search`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${input.apiKey}`,
        },
        body: JSON.stringify({
          query: searchInput.query,
          max_results: searchInput.maxResults,
          search_depth: "advanced",
          include_answer: false,
          include_raw_content: false,
          ...(searchInput.recencyDays
            ? { days: searchInput.recencyDays }
            : {}),
        }),
      });

      if (!response.ok) {
        throw new Error(
          `Tavily search failed with ${response.status} ${response.statusText}`.trim(),
        );
      }

      const payload = (await response.json()) as TavilyResponse;
      const fetchedAt = new Date().toISOString();
      const seen = new Set<string>();
      const sources: WebSource[] = [];

      for (const result of parseResults(payload)) {
        if (
          typeof result.title !== "string" ||
          typeof result.url !== "string" ||
          typeof result.content !== "string"
        ) {
          continue;
        }

        let url: string;

        try {
          url = normalizePublicHttpUrl(result.url);
        } catch {
          continue;
        }

        if (seen.has(url)) {
          continue;
        }

        seen.add(url);
        const snippet = result.content.slice(0, 1_200);
        sources.push({
          id: url,
          title: result.title.trim() || url,
          url,
          snippet,
          ...(typeof result.published_date === "string"
            ? { publishedAt: result.published_date }
            : {}),
          fetchedAt,
          score: scoreSource(searchInput.query, result.title, snippet),
        });
      }

      return sources
        .sort((left, right) => right.score - left.score)
        .slice(0, searchInput.maxResults);
    },
  };
}

export function getWebSearchMaxResults() {
  const configured = Number(process.env.WEB_SEARCH_MAX_RESULTS ?? 6);

  return Number.isInteger(configured) && configured > 0
    ? Math.min(configured, 6)
    : 6;
}

export function createWebSearchClientFromEnv() {
  const provider = process.env.WEB_SEARCH_PROVIDER ?? "tavily";
  const apiKey = process.env.WEB_SEARCH_API_KEY;

  if (provider !== "tavily") {
    throw new Error(`Unsupported web search provider: ${provider}`);
  }

  if (!apiKey) {
    throw new Error("Missing WEB_SEARCH_API_KEY");
  }

  return createTavilySearchClient({
    apiKey,
    baseURL: process.env.WEB_SEARCH_BASE_URL,
  });
}
