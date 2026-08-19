import { afterEach, describe, expect, it, vi } from "vitest";

const guideInput = {
  place: {
    id: "nanluoguxiang",
    name: "南锣鼓巷",
    district: "东城区",
    tags: ["拍照"],
    categories: ["街区"],
    recommendation: "适合步行探索。",
  },
  nearbyPlaces: [],
  weather: { source: "amap" },
  routeOptions: [],
  origin: "家",
  date: "2026-08-10",
  companion: "朋友",
  budgetLevel: "100to300",
  preferences: ["拍照"],
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("aiService", () => {
  it("falls back when the browser cannot reach the LLM proxy", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://example.supabase.co/functions/v1");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const { aiService } = await import("./aiService");

    await expect(aiService.generateGuide(guideInput as never)).resolves.toBeUndefined();
  });

  it("falls back when the LLM response fails schema validation", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://example.supabase.co/functions/v1");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ result: { timeline: "invalid" } }))));
    const { aiService } = await import("./aiService");

    await expect(aiService.generateGuide(guideInput as never)).resolves.toBeUndefined();
  });
});
