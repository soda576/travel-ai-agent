import { describe, expect, it, vi } from "vitest";
import { conversationService } from "../src/services/conversationService";
import { tripService } from "../src/services/tripService";
import { AgentRuntimeService } from "../src/services/agentRuntimeService";
import { hybridStorageManager } from "../src/services/hybridStorageManager";
import { dataGovernanceService } from "../src/services/dataGovernanceService";
import type { Place } from "../src/types/place";

vi.mock("../src/services/planningIntentService", () => ({
  planningIntentService: {
    resolve: vi.fn(async () => ({
      destinationQuery: "故宫",
      cityId: "beijing",
      preferences: ["雨天"],
      missingFields: [],
      confidence: 0.9,
    })),
  },
}));

describe("console e2e integration contract", () => {
  it("runs full agent conversation to trip generation pipeline synchronously with fallbacks", async () => {
    // 1. Create conversation
    const conv = conversationService.create("beijing", "E2E 测试对话");
    expect(conv.id).toBeTruthy();

    // 2. Run agent runtime
    const runtime = new AgentRuntimeService({ apiBaseUrl: null });
    const result = await runtime.run({
      conversationId: conv.id,
      text: "故宫雨天亲子半日游",
      cityId: "beijing",
    });

    expect(result.replyMarkdown).toContain("故宫");
    expect(result.planSession).toBeTruthy();
    expect(result.generationSource).toBe("rules");

    // 3. Save plan to trip
    if (result.planSession) {
      const { trip, items } = tripService.createFromPlan(result.planSession, conv.id);
      expect(trip.id).toBeTruthy();
      expect(items.length).toBeGreaterThan(0);

      // Toggle item check
      const updated = tripService.toggleItem(trip.id, items[0].id);
      expect(updated.items[0].status).toBe("completed");

      // Calculate progress
      const progress = tripService.calculateProgress(updated.items);
      expect(progress).toBeGreaterThan(0);
    }

    // 4. Hybrid storage status
    const status = hybridStorageManager.getStatus();
    expect(status.mode).toBeTruthy();

    // 5. Data governance audit
    const place: Place = {
      id: "p-1",
      name: "测试",
      cityId: "beijing",
      district: "东城",
      address: "",
      categories: [],
      tags: [],
      description: "",
      recommendation: "",
      bestFor: [],
      suitableWeather: [],
      suitableTime: [],
      estimatedDurationHours: 1,
      estimatedCostLevel: "low",
      estimatedCostText: "",
      indoorOutdoor: "indoor",
      crowdLevel: "low",
      reservationRequired: false,
      openingHoursText: "",
    };
    const audit = dataGovernanceService.getAuditBadge(place);
    expect(audit.badgeText).toBeTruthy();
  }, 15_000);
});
