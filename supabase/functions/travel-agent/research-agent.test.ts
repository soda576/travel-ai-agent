import { describe, expect, it, vi } from "vitest";
import { researchQueriesFor, researchTravelPlan } from "./research-agent";
import { emptyPlanningState } from "./contracts";

describe("Travel Agent Research Agent", () => {
  it("uses bounded queries and keeps source URLs in the evidence pack", async () => {
    const state = {
      ...emptyPlanningState(),
      destination: "南锣鼓巷",
      startDate: "2026-08-15",
      endDate: "2026-08-16",
      preferences: ["拍照"],
    };
    expect(researchQueriesFor(state)).toEqual([
      "南锣鼓巷 游玩攻略 交通",
      "南锣鼓巷 官方 开放时间 预约",
      "南锣鼓巷 周边 景点 2日游",
      "南锣鼓巷 拍照 攻略",
    ]);
    const result = await researchTravelPlan(state, vi.fn(async () => ({
      source: "serper" as const,
      providers: ["serper" as const],
      articles: [{ title: "南锣路线", sourceUrl: "https://example.com/guide", summary: "公开摘要", placeNames: ["南锣鼓巷"] }],
    })));
    expect(result.status).toBe("ready");
    expect(result.evidence[0]).toMatchObject({ provider: "serper", sourceUrl: "https://example.com/guide" });
  });

  it("filters encyclopedia and education results and reports unavailable providers honestly", async () => {
    const state = { ...emptyPlanningState(), destination: "南锣鼓巷" };
    const result = await researchTravelPlan(state, async () => ({
      source: "serper" as const,
      providers: ["serper" as const],
      fallbackReason: "serper-timeout",
      articles: [
        { title: "南锣鼓巷百科", sourceUrl: "https://wikipedia.org/wiki/example", summary: "百科" },
        { title: "南锣鼓巷公开攻略", sourceUrl: "https://example.com/safe", summary: "摘要" },
      ],
    }));
    expect(result.evidence).toHaveLength(1);
    expect(result.status).toBe("partial");
    expect(result.fallbackReason).toContain("serper-timeout");
  });
});
