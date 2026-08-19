export type TavilyMode = "ready" | "provider-not-configured" | "api-key-not-configured";

export const getTavilyMode = (provider: string | undefined, apiKey: string | undefined): TavilyMode => {
  if (provider !== "tavily") return "provider-not-configured";
  return apiKey ? "ready" : "api-key-not-configured";
};

export const getTavilyFailureReason = (status?: number) =>
  status ? `tavily-http-${status}` : "tavily-request-failed";

export const buildTavilySearchPayload = (query: string) => ({
  query,
  search_depth: "basic",
  max_results: 5,
  include_answer: false,
  include_raw_content: false,
  include_images: false,
});

export const buildSerperSearchPayload = (query: string) => ({
  q: query,
  gl: "cn",
  hl: "zh-cn",
  num: 5,
});

export const buildSerpApiSearchUrl = (query: string, apiKey: string) => {
  const url = new URL("https://serpapi.com/search.json");
  url.search = new URLSearchParams({
    engine: "google",
    q: query,
    gl: "cn",
    hl: "zh-cn",
    num: "5",
    api_key: apiKey,
  }).toString();
  return url.toString();
};

export const getSerpApiFailureReason = (status?: number) =>
  status ? `serpapi-http-${status}` : "serpapi-request-failed";
