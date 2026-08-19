import { describe, expect, it, vi } from "vitest";

describe("weatherService real-date contract", () => {
  it("does not turn a future date into the current mock weather when the service is unavailable", async () => {
    vi.resetModules();
    const module = await import("./weatherService");
    const future = "2099-01-01";
    const result = await module.weatherService.getDailyForecast("beijing", future);
    expect(result.date).toBe(future);
    expect(result.status).toBe("unavailable");
    expect(result.source).toBe("unavailable");
    expect(result.description).toContain("暂无");
  });

  it("parses only the requested cast from an all-extensions forecast response", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_API_BASE_URL", "https://example.test/functions/v1");
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({
      forecasts: [{ casts: [
        { date: "2099-01-01", dayweather: "晴", daytemp: "18", nighttemp: "4", daypower: "3" },
        { date: "2099-01-02", dayweather: "雨", daytemp: "10", nighttemp: "2", daypower: "2" },
      ] }],
    }), { status: 200 }));
    const module = await import("./weatherService");
    const result = await module.weatherService.getDailyForecast("beijing", "2099-01-02");
    expect(result).toMatchObject({ date: "2099-01-02", description: "雨", status: "available", source: "amap" });
    expect(String(fetcher.mock.calls[0]?.[0])).toContain("extensions=all");
    fetcher.mockRestore();
    vi.unstubAllEnvs();
  });
});
