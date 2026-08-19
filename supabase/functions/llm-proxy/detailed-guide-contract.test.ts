import { describe, expect, it } from "vitest";
import { detailedGuideSchemaInstruction, normalizeDetailedGuide } from "./detailed-guide-contract";

describe("detailed guide prompt contract", () => {
  it("describes every nested object required by the runtime validator", () => {
    expect(detailedGuideSchemaInstruction).toContain('"confirmedInputs"');
    expect(detailedGuideSchemaInstruction).toContain('"weather"');
    expect(detailedGuideSchemaInstruction).toContain('"segments"');
    expect(detailedGuideSchemaInstruction).toContain('"evidenceIds"');
    expect(detailedGuideSchemaInstruction).toContain('"map"');
    expect(detailedGuideSchemaInstruction).toContain('"sourceAudit"');
    expect(detailedGuideSchemaInstruction).toContain('"generatedAt"');
  });

  it("restores verified route, weather, audit and evidence fields after model output", () => {
    const route = { id: "amap-transit", mode: "subway", title: "公共交通", durationMinutes: 18, costText: "约 4 元", detail: "高德路线", source: "amap" };
    const weather = { date: "2026-08-15", status: "available", description: "晴", advice: "注意防晒", source: "amap" };
    const audit = { id: "source-route", label: "路线", source: "amap", status: "ready", detail: "真实路线" };
    const normalized = normalizeDetailedGuide({
      schemaVersion: "detailed-guide.v1",
      overview: "故宫一日攻略",
      confirmedInputs: {},
      reservationChecklist: [],
      days: [{
        date: "2026-08-15",
        title: "故宫一日",
        weather: {},
        segments: [{ startTime: "09:30", title: "抵达", placeName: "故宫博物院", description: "开始参观", evidenceIds: ["evidence-ok", "invented"] }],
      }],
      diningAreaAdvice: [],
      budgetBreakdown: [],
      alternatives: [],
      pitfalls: [],
      map: { state: "unavailable", note: "", routes: [] },
      sourceAudit: [],
      generatedAt: "",
    }, {
      state: { destination: "故宫博物院", startDate: "2026-08-15", endDate: "2026-08-15", partySize: "twoToThree", origin: "北京站", transportMode: "transit", budgetLevel: "100to300", preferences: ["历史"] },
      evidence: [{ id: "evidence-ok" }],
      weatherByDate: [weather],
      routes: [route],
      mapState: "live",
      sourceAudit: [audit],
    });

    expect(normalized.confirmedInputs).toMatchObject({ destination: "故宫博物院", origin: "北京站" });
    expect(normalized.days[0].weather).toEqual(weather);
    expect(normalized.days[0].segments[0].evidenceIds).toEqual(["evidence-ok"]);
    expect(normalized.map).toMatchObject({ state: "live", routes: [route] });
    expect(normalized.sourceAudit).toEqual([audit]);
  });
});
