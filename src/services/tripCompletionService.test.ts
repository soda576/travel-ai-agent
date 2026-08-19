import { beforeEach, describe, expect, it } from "vitest";
import type { PlanSession } from "../types/planSession";
import { storageService } from "./storageService";
import { tripService } from "./tripService";
import { completeTripWithFootprints } from "./tripCompletionService";

const plan: PlanSession = {
  id: "completion-plan",
  cityId: "beijing",
  destination: "故宫博物院",
  origin: "北京站",
  date: "2026-08-11",
  companion: "朋友",
  budgetLevel: "100to300",
  mode: "search",
  theme: "历史",
  candidatePlaceNames: ["故宫博物院", "景山公园"],
  selectedPlaceIds: ["forbidden-city", "forbidden-city", "jingshan-park"],
  summary: "测试行程",
  weatherAdvice: "以实时天气为准",
  budgetText: "以官方为准",
  timeline: [
    { time: "09:00", title: "故宫", description: "游览", icon: "map-pin" },
    { time: "12:00", title: "故宫", description: "休息", icon: "map-pin" },
    { time: "15:00", title: "景山", description: "登高", icon: "map-pin" },
  ],
  transportOptions: [],
  sourceAudit: [],
  generatedAt: "2026-08-11T00:00:00Z",
  updatedAt: "2026-08-11T00:00:00Z",
  persistence: "local",
};

describe("completeTripWithFootprints", () => {
  beforeEach(() => {
    tripService._resetMemoryStore();
    storageService.saveVisits([]);
  });

  it("creates deduplicated local footprints and is idempotent", async () => {
    const { trip } = tripService.createFromPlan(plan);
    const first = await completeTripWithFootprints(trip.id);
    expect(first.createdFootprintCount).toBe(2);
    expect(storageService.getVisits()).toHaveLength(2);
    expect(storageService.getVisits().every((visit) => visit.sourceTripId === trip.id)).toBe(true);

    const second = await completeTripWithFootprints(trip.id);
    expect(second.createdFootprintCount).toBe(0);
    expect(storageService.getVisits()).toHaveLength(2);
  });
});
