import { describe, expect, it, vi } from "vitest";
import { searchInspiration } from "./search";

const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const serpCards = [
  { title: "南锣鼓巷路线", link: "https://example.com/1", snippet: "路线" },
  { title: "南锣鼓巷咖啡", link: "https://example.com/2", snippet: "咖啡" },
  { title: "南锣鼓巷展览", link: "https://example.com/3", snippet: "展览" },
];

describe("searchInspiration", () => {
  it("uses Serper alone when it returns three safe unique cards", async () => {
    const fetcher = vi.fn().mockResolvedValue(response({ organic: serpCards }));

    const result = await searchInspiration({ query: "南锣鼓巷", serperKey: "serper-secret", fetcher });

    expect(result).toMatchObject({ source: "serper", providers: ["serper"] });
    expect(result.providerOutcomes).toEqual([
      { provider: "serper", outcome: "success", cardCount: 3 },
    ]);
    expect(fetcher).toHaveBeenCalledWith("https://google.serper.dev/search", expect.objectContaining({
      method: "POST",
      headers: expect.objectContaining({ "X-API-KEY": "serper-secret" }),
    }));
    expect(JSON.stringify(result)).not.toContain("serper-secret");
  });

  it("uses SerpAPI alone when it returns three safe unique cards", async () => {
    const fetcher = vi.fn().mockResolvedValue(response({ organic_results: serpCards }));

    const result = await searchInspiration({ query: "南锣鼓巷", serpApiKey: "serp-secret", tavilyApiKey: "tavily-secret", fetcher });

    expect(result).toMatchObject({ source: "serpapi", providers: ["serpapi"] });
    expect(result.providerOutcomes).toEqual([
      { provider: "serpapi", outcome: "success", cardCount: 3 },
    ]);
    expect(result.articles).toHaveLength(3);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(String(fetcher.mock.calls[0]?.[0])).toContain("api_key=serp-secret");
    expect(JSON.stringify(result)).not.toContain("serp-secret");
    expect(JSON.stringify(result)).not.toContain("tavily-secret");
  });

  it("merges sparse SerpAPI cards with Tavily cards and reports Tavily as the completing source", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(response({ organic_results: serpCards.slice(0, 1) }))
      .mockResolvedValueOnce(response({ results: [{ title: "南锣鼓巷餐厅", url: "https://example.com/4", content: "吃饭" }] }));

    const result = await searchInspiration({ query: "南锣鼓巷", serpApiKey: "serp-secret", tavilyApiKey: "tavily-secret", fetcher });

    expect(result).toMatchObject({ source: "tavily", providers: ["serpapi", "tavily"] });
    expect(result.providerOutcomes).toEqual([
      { provider: "serper", outcome: "not-configured", cardCount: 0 },
      { provider: "serpapi", outcome: "insufficient-results", cardCount: 1 },
      { provider: "tavily", outcome: "success", cardCount: 1 },
    ]);
    expect(result.articles).toHaveLength(2);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("uses Tavily when SerpAPI is unavailable", async () => {
    const fetcher = vi.fn().mockResolvedValue(response({ results: [{ title: "南锣鼓巷攻略", url: "https://example.com/4", content: "吃饭" }] }));

    const result = await searchInspiration({ query: "南锣鼓巷", tavilyApiKey: "tavily-secret", fetcher });

    expect(result).toMatchObject({ source: "tavily", providers: ["tavily"] });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(result)).not.toContain("tavily-secret");
  });

  it("returns a provider-specific fallback when both providers fail", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(response({}, 503))
      .mockResolvedValueOnce(response({}, 401));

    const result = await searchInspiration({ query: "南锣鼓巷", serpApiKey: "serp-secret", tavilyApiKey: "tavily-secret", fetcher });

    expect(result).toEqual({
      articles: [],
      source: "fallback",
      providers: [],
      providerOutcomes: [
        { provider: "serper", outcome: "not-configured", cardCount: 0 },
        { provider: "serpapi", outcome: "http-503", cardCount: 0 },
        { provider: "tavily", outcome: "http-401", cardCount: 0 },
      ],
      fallbackReason: "serper-api-key-not-configured",
    });
    expect(JSON.stringify(result)).not.toContain("serp-secret");
    expect(JSON.stringify(result)).not.toContain("tavily-secret");
  });

  it("does not make an upstream request when no provider key is configured", async () => {
    const fetcher = vi.fn();

    const result = await searchInspiration({ query: "南锣鼓巷", fetcher });

    expect(result).toEqual({
      articles: [],
      source: "fallback",
      providers: [],
      providerOutcomes: [
        { provider: "serper", outcome: "not-configured", cardCount: 0 },
        { provider: "serpapi", outcome: "not-configured", cardCount: 0 },
        { provider: "tavily", outcome: "not-configured", cardCount: 0 },
      ],
      fallbackReason: "serper-api-key-not-configured",
    });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
