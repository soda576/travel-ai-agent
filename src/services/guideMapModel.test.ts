import { describe, expect, it } from "vitest";
import type { PlanSession } from "../types/planSession";
import { buildGuideMapModel } from "./guideMapModel";

describe("guide map truthfulness contract", () => {
  const dummyBaseSession: PlanSession = {
    id: "session-1",
    cityId: "shanghai",
    destination: "上海外滩",
    origin: "人民广场",
    date: "2026-08-15",
    companion: "朋友",
    budgetLevel: "medium",
    mode: "search",
    theme: "观光",
    candidatePlaceNames: ["外滩"],
    selectedPlaceIds: [],
    summary: "外滩一日游",
    weatherAdvice: "晴朗",
    budgetText: "约200元",
    timeline: [],
    transportOptions: [],
    sourceAudit: [],
    generatedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    persistence: "local",
  };

  it("does not invent Beijing coordinates for a Shanghai plan", () => {
    const shanghaiPlanWithoutCoordinates: PlanSession = {
      ...dummyBaseSession,
      cityId: "shanghai",
      destination: "上海外滩",
    };
    const model = buildGuideMapModel(shanghaiPlanWithoutCoordinates);
    expect(model.originPoint).toBeUndefined();
    expect(model.destinationPoint).toBeUndefined();
    expect(model.dataState).toBe("unavailable");
  });

  it("does not call estimated routes live AMap data", () => {
    const planWithMockRoute: PlanSession = {
      ...dummyBaseSession,
      originPoint: { lat: 31.2304, lng: 121.4737, source: "mock" },
      destinationPoint: { lat: 31.2400, lng: 121.4900, source: "mock" },
      transportOptions: [
        {
          id: "t-1",
          mode: "subway",
          title: "地铁",
          durationMinutes: 15,
          costText: "￥3",
          detail: "本地估算",
          source: "mock",
        },
      ],
    };
    const model = buildGuideMapModel(planWithMockRoute);
    expect(model.dataState).toBe("estimated");
    expect(model.transportOptions.every((item) => item.source !== "amap")).toBe(true);
  });

  it("preserves verified AMap coordinates and routes", () => {
    const planWithVerifiedAmapData: PlanSession = {
      ...dummyBaseSession,
      originPoint: { lat: 31.2304, lng: 121.4737, source: "amap" },
      destinationPoint: { lat: 31.2400, lng: 121.4900, source: "amap" },
      transportOptions: [
        {
          id: "t-1",
          mode: "subway",
          title: "地铁2号线",
          durationMinutes: 12,
          costText: "￥3",
          detail: "真实路线",
          source: "amap",
        },
      ],
    };
    const model = buildGuideMapModel(planWithVerifiedAmapData);
    expect(model.dataState).toBe("live");
  });
});
