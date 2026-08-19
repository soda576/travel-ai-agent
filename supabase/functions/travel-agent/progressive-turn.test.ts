import { describe, expect, it } from "vitest";
import { emptyPlanningState } from "./contracts";
import { orchestrateProgressiveTurn, orchestrateProgressiveTurnWithServices } from "./orchestrator";
import { writeDetailedGuide } from "./guide-writer-agent";

describe("travel-agent progressive turn contract", () => {
  it("does not call a guide path for an incomplete destination request", () => {
    const result = orchestrateProgressiveTurn({
      cityId: "beijing",
      text: "我想去南锣鼓巷",
      action: { type: "message", text: "我想去南锣鼓巷" },
    });
    expect(result.version).toBe("agent-turn.v2");
    expect(result.kind).toBe("clarification");
    expect(result.question?.field).toBe("partySize");
    expect(result.planSession).toBeUndefined();
  });

  it("returns confirmation for complete fields and guide only after confirm", () => {
    const state = {
      ...emptyPlanningState(),
      destination: "南锣鼓巷",
      partySize: "twoToThree" as const,
      startDate: "2026-08-15",
      endDate: "2026-08-15",
      origin: "北京站",
      originPoint: { lat: 39.9042, lng: 116.427, source: "amap" as const },
      transportMode: "transit" as const,
      budgetLevel: "100to300" as const,
      pace: "balanced" as const,
    };
    const confirmation = orchestrateProgressiveTurn({ cityId: "beijing", text: "", planningState: state, action: { type: "message", text: "" } });
    expect(confirmation.kind).toBe("confirmation");
    expect(confirmation.planSession).toBeUndefined();

    const guide = orchestrateProgressiveTurn({ cityId: "beijing", text: "确认并生成攻略", planningState: confirmation.planningState, action: { type: "confirm" } });
    expect(guide.kind).toBe("guide");
    expect(guide.planSession).toBeDefined();
  });

  it("allows the required fields to reach confirmation without optional preferences", () => {
    const state = {
      ...emptyPlanningState(),
      destination: "南锣鼓巷",
      partySize: "solo" as const,
      startDate: "2026-08-15",
      endDate: "2026-08-15",
      origin: "北京站",
      originPoint: { lat: 39.9042, lng: 116.427, source: "amap" as const },
      transportMode: "walking" as const,
    };
    const result = orchestrateProgressiveTurn({ cityId: "beijing", planningState: state, action: { type: "message", text: "" } });
    expect(result.kind).toBe("confirmation");
    expect(result.planningState.missingFields).toEqual([]);
  });

  it("treats continuation text as resume instead of replacing the destination", () => {
    const result = orchestrateProgressiveTurn({
      cityId: "beijing",
      text: "继续",
      planningState: {
        ...emptyPlanningState(),
        destination: "南锣鼓巷",
        missingFields: ["partySize", "dateRange", "origin", "transportMode"],
        revision: 1,
      },
      action: { type: "message", text: "继续" },
    });

    expect(result.planningState.destination).toBe("南锣鼓巷");
    expect(result.question?.field).toBe("partySize");
  });

  it("keeps the persisted plan session generation metadata aligned with the writer", async () => {
    const state = {
      ...emptyPlanningState(),
      destination: "南锣鼓巷",
      partySize: "solo" as const,
      startDate: "2026-08-15",
      endDate: "2026-08-15",
      origin: "北京站",
      originPoint: { lat: 39.9042, lng: 116.427, source: "amap" as const },
      transportMode: "transit" as const,
    };
    const result = await orchestrateProgressiveTurnWithServices(
      { cityId: "beijing", planningState: state, action: { type: "confirm" } },
      {
        research: async () => ({ evidence: [], providers: [], providerOutcomes: [], status: "unavailable" }),
        writeGuide: async (input) => ({ result: writeDetailedGuide(input), provider: "deepseek", model: "deepseek-chat" }),
      },
    );

    expect(result.generationSource).toBe("ai");
    expect(result.planSession).toMatchObject({
      generationSource: "ai",
      provider: "deepseek",
      model: "deepseek-chat",
    });
  });
});
