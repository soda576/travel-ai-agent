import {
  buildSerpApiSearchUrl,
  buildSerperSearchPayload,
  buildTavilySearchPayload,
  getSerpApiFailureReason,
  getTavilyFailureReason,
} from "./provider.ts";
import { dedupeArticles, sanitizeSearchResults } from "./sanitize.ts";

type SearchArticle = ReturnType<typeof sanitizeSearchResults>[number];
type SearchSource = "serper" | "serpapi" | "tavily" | "fallback";
type ProviderName = "serper" | "serpapi" | "tavily";
type ProviderOutcomeCategory = "success" | `http-${number}` | "request-failed" | "no-safe-results" | "insufficient-results" | "not-configured";

export type ProviderOutcome = {
  provider: ProviderName;
  outcome: ProviderOutcomeCategory;
  cardCount: number;
};

type SearchOptions = {
  query: string;
  placeName?: string;
  serperKey?: string;
  serpApiKey?: string;
  tavilyApiKey?: string;
  fetcher?: typeof fetch;
};

export type InspirationSearchResult = {
  articles: SearchArticle[];
  source: SearchSource;
  providers: ProviderName[];
  providerOutcomes: ProviderOutcome[];
  fallbackReason?: string;
};

const outcomeForCards = (cardCount: number, minimumCards: number): ProviderOutcomeCategory => {
  if (cardCount === 0) return "no-safe-results";
  return cardCount >= minimumCards ? "success" : "insufficient-results";
};

export const searchInspiration = async ({
  query,
  placeName,
  serperKey,
  serpApiKey,
  tavilyApiKey,
  fetcher = fetch,
}: SearchOptions): Promise<InspirationSearchResult> => {
  let serperArticles: SearchArticle[] = [];
  let serperFailureReason: string | undefined;
  let serperOutcome: ProviderOutcome;

  if (serperKey) {
    try {
      const response = await fetcher("https://google.serper.dev/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": serperKey,
        },
        body: JSON.stringify(buildSerperSearchPayload(query)),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) {
        serperFailureReason = `serper-http-${response.status}`;
        serperOutcome = { provider: "serper", outcome: `http-${response.status}`, cardCount: 0 };
      } else {
        const data = await response.json();
        serperArticles = dedupeArticles(sanitizeSearchResults(data.organic, placeName));
        serperOutcome = { provider: "serper", outcome: outcomeForCards(serperArticles.length, 3), cardCount: serperArticles.length };
      }
    } catch {
      serperFailureReason = "serper-request-failed";
      serperOutcome = { provider: "serper", outcome: "request-failed", cardCount: 0 };
    }
  } else {
    serperFailureReason = "serper-api-key-not-configured";
    serperOutcome = { provider: "serper", outcome: "not-configured", cardCount: 0 };
  }

  if (serperArticles.length >= 3) {
    return { articles: serperArticles, source: "serper", providers: ["serper"], providerOutcomes: [serperOutcome] };
  }

  let serpArticles: SearchArticle[] = [];
  let serpFailureReason: string | undefined;
  let serpOutcome: ProviderOutcome;

  if (serpApiKey) {
    try {
      const response = await fetcher(buildSerpApiSearchUrl(query, serpApiKey), {
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) {
        serpFailureReason = getSerpApiFailureReason(response.status);
        serpOutcome = { provider: "serpapi", outcome: `http-${response.status}`, cardCount: 0 };
      } else {
        const data = await response.json();
        serpArticles = dedupeArticles(sanitizeSearchResults(data.organic_results, placeName));
        serpOutcome = { provider: "serpapi", outcome: outcomeForCards(serpArticles.length, 3), cardCount: serpArticles.length };
      }
    } catch {
      serpFailureReason = getSerpApiFailureReason();
      serpOutcome = { provider: "serpapi", outcome: "request-failed", cardCount: 0 };
    }
  } else {
    serpFailureReason = "serpapi-api-key-not-configured";
    serpOutcome = { provider: "serpapi", outcome: "not-configured", cardCount: 0 };
  }

  if (serpArticles.length >= 3) {
    return { articles: serpArticles, source: "serpapi", providers: ["serpapi"], providerOutcomes: [serpOutcome] };
  }

  let tavilyArticles: SearchArticle[] = [];
  let tavilyFailureReason: string | undefined;
  let tavilyOutcome: ProviderOutcome;
  if (tavilyApiKey) {
    try {
      const response = await fetcher("https://api.tavily.com/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${tavilyApiKey}`,
        },
        body: JSON.stringify(buildTavilySearchPayload(query)),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) {
        tavilyFailureReason = getTavilyFailureReason(response.status);
        tavilyOutcome = { provider: "tavily", outcome: `http-${response.status}`, cardCount: 0 };
      } else {
        const data = await response.json();
        tavilyArticles = dedupeArticles(sanitizeSearchResults(data.results, placeName));
        tavilyOutcome = { provider: "tavily", outcome: outcomeForCards(tavilyArticles.length, 1), cardCount: tavilyArticles.length };
      }
    } catch {
      tavilyFailureReason = getTavilyFailureReason();
      tavilyOutcome = { provider: "tavily", outcome: "request-failed", cardCount: 0 };
    }
  } else {
    tavilyFailureReason = "tavily-api-key-not-configured";
    tavilyOutcome = { provider: "tavily", outcome: "not-configured", cardCount: 0 };
  }

  const articles = dedupeArticles([...serperArticles, ...serpArticles, ...tavilyArticles]);
  if (tavilyArticles.length) {
    return {
      articles,
      source: "tavily",
      providers: [serperArticles.length ? "serper" : undefined, serpArticles.length ? "serpapi" : undefined, "tavily"].filter((provider): provider is ProviderName => Boolean(provider)),
      providerOutcomes: [serperOutcome, serpOutcome, tavilyOutcome],
    };
  }
  if (serperArticles.length) {
    return { articles, source: "serper", providers: ["serper"], providerOutcomes: [serperOutcome, serpOutcome, tavilyOutcome] };
  }
  if (serpArticles.length) {
    return { articles, source: "serpapi", providers: ["serpapi"], providerOutcomes: [serperOutcome, serpOutcome, tavilyOutcome] };
  }

  return {
    articles: [],
    source: "fallback",
    providers: [],
    providerOutcomes: [serperOutcome, serpOutcome, tavilyOutcome],
    fallbackReason: serperFailureReason || serpFailureReason || tavilyFailureReason || "search-not-configured",
  };
};
