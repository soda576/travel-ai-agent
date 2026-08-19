import { beforeEach, describe, expect, it } from "vitest";
import type { PlanSession } from "../types/planSession";
import { tripService } from "./tripService";
import { appDataService } from "./appDataService";

const mockPlanSession: PlanSession = {
  id: "session-test-1",
  cityId: "beijing",
  destination: "北京公园散步",
  origin: "家",
  date: "2026-08-15",
  companion: "朋友",
  budgetLevel: "low",
  mode: "search",
  theme: "自然风光",
  candidatePlaceNames: ["奥林匹克森林公园"],
  selectedPlaceIds: ["place-101"],
  summary: "奥森散步指南",
  weatherAdvice: "微风宜人",
  budgetText: "约 50 元",
  timeline: [
    {
      time: "09:30",
      title: "游览奥森公园",
      description: "沿南园步道散步",
      icon: "trees",
    },
    {
      time: "12:00",
      title: "午餐休息",
      description: "周边餐馆吃饭",
      icon: "utensils",
    },
  ],
  transportOptions: [],
  sourceAudit: [
    { id: "sa-101", label: "奥林匹克森林公园", source: "curated", status: "ready", detail: "已复核" },
  ],
  generatedAt: "2026-08-11T10:00:00Z",
  updatedAt: "2026-08-11T10:00:00Z",
  persistence: "local",
};

describe("tripService", () => {
  beforeEach(() => {
    tripService._resetMemoryStore();
  });

  it("creates trip and trip items from PlanSession idempotently", () => {
    const { trip: trip1, items: items1 } = tripService.createFromPlan(mockPlanSession, "conv-1");
    expect(trip1.id).toBeTruthy();
    expect(trip1.title).toContain("北京公园散步");
    expect(trip1.progress).toBe(0);
    expect(items1.length).toBe(2);

    // Second call with same planSessionId returns existing trip
    const { trip: trip2 } = tripService.createFromPlan(mockPlanSession, "conv-1");
    expect(trip2.id).toBe(trip1.id);
  });

  it("toggles trip items and calculates progress percentage accurately", () => {
    const { trip, items } = tripService.createFromPlan(mockPlanSession, "conv-1");

    const updated1 = tripService.toggleItem(trip.id, items[0].id);
    expect(updated1.items.find((i) => i.id === items[0].id)?.status).toBe("completed");
    expect(updated1.trip.progress).toBe(50); // 1 out of 2 items = 50%

    const updated2 = tripService.toggleItem(trip.id, items[0].id); // Undo toggle
    expect(updated2.items.find((i) => i.id === items[0].id)?.status).toBe("pending");
    expect(updated2.trip.progress).toBe(0);
  });

  it("completes full trip and creates footprints idempotently without duplicates", () => {
    const { trip } = tripService.createFromPlan(mockPlanSession, "conv-1");

    const completed1 = tripService.completeTrip(trip.id);
    expect(completed1?.status).toBe("completed");
    expect(completed1?.completedAt).toBeTruthy();

    const footprints1 = appDataService.getFootprints();
    expect(footprints1.length).toBeGreaterThan(0);
    expect(footprints1[0].placeId).toBe("place-101");
    const countAfterFirstComplete = footprints1.length;

    // Second complete call on same trip must be idempotent and create 0 duplicate footprints
    tripService.completeTrip(trip.id);
    const footprints2 = appDataService.getFootprints();
    expect(footprints2.length).toBe(countAfterFirstComplete);
  });
});
