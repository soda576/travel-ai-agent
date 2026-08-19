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

  it("keeps the final AI metadata, route audit, map state, and markdown aligned", async () => {
    const state = {
      ...emptyPlanningState(),
      destination: "南锣鼓巷",
      partySize: "twoToThree" as const,
      startDate: "2026-08-15",
      endDate: "2026-08-15",
      origin: "北京站",
      originPoint: { lat: 39.9042, lng: 116.427, source: "amap" as const },
      transportMode: "transit" as const,
    };
    const route = {
      id: "amap-transit",
      mode: "subway" as const,
      title: "公共交通",
      durationMinutes: 28,
      costText: "约 4 元",
      detail: "高德真实路线",
      source: "amap" as const,
    };
    const result = await orchestrateProgressiveTurnWithServices(
      { cityId: "beijing", planningState: state, action: { type: "confirm" } },
      {
        research: async () => ({
          evidence: [{
            id: "evidence-serper-1",
            provider: "serper",
            sourceType: "guide",
            title: "南锣鼓巷攻略",
            summary: "路线灵感",
            sourceUrl: "https://example.com/guide",
            retrievedAt: "2026-08-15T00:00:00.000Z",
            claims: [],
            relatedPlaceNames: ["南锣鼓巷"],
          }],
          providers: ["serper"],
          providerOutcomes: [],
          status: "ready",
        }),
        verifyPlace: async () => ({
          status: "verified" as const,
          place: { id: "nanluoguxiang", name: "南锣鼓巷", source: "curated" },
          allowedPlaceNames: ["南锣鼓巷"],
          destinationPoint: { lat: 39.937, lng: 116.403, source: "amap" as const, label: "南锣鼓巷" },
        }),
        weatherRoute: async () => ({
          weatherByDate: [{ date: "2026-08-15", status: "available" as const, description: "晴", advice: "适合出行", source: "amap" as const }],
          routes: [route],
          mapState: "live" as const,
          fallbackReasons: [],
        }),
        writeGuide: async (input) => ({
          result: writeDetailedGuide(input),
          provider: "deepseek",
          model: "deepseek-chat",
        }),
      },
    );

    expect(result.generationSource).toBe("ai");
    expect(result.provider).toBe("deepseek");
    expect(result.planSession).toMatchObject({ generationSource: "ai", provider: "deepseek", model: "deepseek-chat", mapState: "live" });
    expect(result.mapState).toBe(result.planSession?.mapState);
    expect(result.detailedGuide?.map.state).toBe("live");
    expect(result.replyMarkdown).not.toContain("规则引擎生成");
    expect(result.replyMarkdown).not.toContain("暂无可核验路线");

    const ids = result.sourceAudit.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    const routeAudits = result.sourceAudit.filter((item) => item.id.startsWith("source-route"));
    expect(routeAudits).toHaveLength(1);
    expect(routeAudits[0]).toMatchObject({ id: "source-route", source: "amap", status: "ready" });
  });

  it("falls back completely to rules when the AI writer fails", async () => {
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
        research: async () => ({ evidence: [], providers: [], providerOutcomes: [], status: "unavailable" as const }),
        writeGuide: async () => { throw new Error("writer unavailable"); },
      },
    );
    expect(result.generationSource).toBe("rules");
    expect(result.provider).toBe("rules");
    expect(result.planSession).toMatchObject({ generationSource: "rules", provider: "rules" });
    expect(result.replyMarkdown).toContain("规则引擎");
    expect(result.replyMarkdown).not.toContain("DeepSeek");
  });
});
