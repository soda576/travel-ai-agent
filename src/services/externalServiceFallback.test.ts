import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

const rejectNetwork = () => {
  vi.stubEnv("VITE_API_BASE_URL", "https://example.supabase.co/functions/v1");
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
};

describe("external service fallbacks", () => {
  it("does not invent coordinates when geocoding is unreachable", async () => {
    rejectNetwork();
    const { mapService } = await import("./mapService");

    await expect(mapService.geocode("南锣鼓巷")).resolves.toBeUndefined();
  });

  it("uses local weather when the weather proxy is unreachable", async () => {
    rejectNetwork();
    const { weatherService } = await import("./weatherService");

    await expect(weatherService.getCurrentWeather("beijing")).resolves.toMatchObject({ source: "mock", cityId: "beijing" });
  });

  it("uses local inspiration cards when search is unreachable", async () => {
    rejectNetwork();
    const { inspirationSearchService } = await import("./inspirationSearchService");

    const articles = await inspirationSearchService.search({ query: "南锣鼓巷", cityId: "beijing", placeName: "南锣鼓巷" });
    expect(articles.length).toBeGreaterThan(0);
    expect(articles[0]?.source).toBe("本地规划");
  });
});
