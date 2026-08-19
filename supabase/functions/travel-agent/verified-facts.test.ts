import { describe, expect, it } from "vitest";
import type { EvidenceItem, PlanningState } from "./contracts.ts";
import { emptyPlanningState } from "./contracts.ts";
import type { DetailedGuide } from "./guide-schema.ts";
import { verifyDetailedGuide } from "./guide-verifier-agent.ts";
import { buildVerifiedFacts, extractPreciseClaims, supportsClaim } from "./verified-facts.ts";

const makeState = (): PlanningState => ({
  ...emptyPlanningState(),
  destination: "南锣鼓巷",
  partySize: "twoToThree",
  startDate: "2099-01-01",
  endDate: "2099-01-01",
  origin: "北京站",
  originPoint: { lat: 39.9042, lng: 116.427, source: "amap" },
  transportMode: "transit",
});

const makeGuide = (overrides: Partial<DetailedGuide> = {}): DetailedGuide => {
  const state = makeState();
  return {
    schemaVersion: "detailed-guide.v1",
    overview: "围绕南锣鼓巷的周末攻略。",
    confirmedInputs: {
      destination: "南锣鼓巷",
      startDate: "2099-01-01",
      endDate: "2099-01-01",
      partySize: "twoToThree",
      origin: "北京站",
      transportMode: "transit",
      budgetLevel: "100to300",
      preferences: [],
    },
    reservationChecklist: ["出发前查看官方开放与预约信息。"],
    days: [{
      date: "2099-01-01",
      title: "南锣鼓巷 第 1 天",
      weather: { date: "2099-01-01", status: "forecast-unavailable", description: "暂无可靠预报", advice: "临近出发确认", source: "unavailable" },
      segments: [
        { startTime: "09:30", title: "前往南锣鼓巷", placeName: "南锣鼓巷", description: "先确认官方信息。", evidenceIds: [] },
      ],
    }],
    diningAreaAdvice: [],
    budgetBreakdown: [{ label: "交通与现场消费", amountText: "按预算控制。", evidenceIds: [] }],
    alternatives: [],
    pitfalls: [],
    map: { state: "unavailable", note: "没有可核验的完整路线。", routes: [] },
    sourceAudit: [],
    generatedAt: "2099-01-01T00:00:00.000Z",
    ...overrides,
  };
};

const guideEvidence = (): EvidenceItem => ({
  id: "evidence-serper-guide",
  provider: "serper",
  sourceType: "guide",
  title: "南锣鼓巷游玩攻略",
  summary: "胡同里有很多咖啡馆。",
  sourceUrl: "https://example.com/travel-guide",
  retrievedAt: "2099-01-01T00:00:00.000Z",
  claims: [],
  relatedPlaceNames: ["南锣鼓巷"],
});

describe("verified facts boundary", () => {
  it("rejects precise opening hours supported only by an ordinary search snippet", () => {
    const guide = makeGuide({ overview: "开放时间 10:00–19:00，建议错峰前往。" });
    const verification = verifyDetailedGuide(guide, {
      state: makeState(),
      allowedPlaceNames: ["南锣鼓巷"],
      evidence: [guideEvidence()],
      verifiedFacts: [],
    });
    expect(verification.ok).toBe(false);
    expect(verification.errors.join(" ")).toContain("10:00");
  });

  it("rejects a precise reservation conclusion when sources conflict", () => {
    const officialA: EvidenceItem = {
      ...guideEvidence(),
      id: "ev-a",
      sourceType: "official",
      sourceUrl: "https://example.gov.cn/a",
      summary: "本馆实行分时预约，需提前预约。",
    };
    const officialB: EvidenceItem = {
      ...guideEvidence(),
      id: "ev-b",
      sourceType: "official",
      sourceUrl: "https://example.gov.cn/b",
      summary: "无需预约，现场排队即可。",
    };
    // Conflicting official sources -> the reservation kind is dropped entirely.
    const facts = buildVerifiedFacts([officialA, officialB]);
    expect(facts.some((fact) => fact.kind === "reservation")).toBe(false);

    const guide = makeGuide({ reservationChecklist: ["必须提前预约"] });
    const verification = verifyDetailedGuide(guide, {
      state: makeState(),
      allowedPlaceNames: ["南锣鼓巷"],
      evidence: [officialA, officialB],
      verifiedFacts: facts,
    });
    expect(verification.ok).toBe(false);
    expect(verification.errors.join(" ")).toContain("预约");
  });

  it("rejects a reservation claim with the opposite polarity", () => {
    const official: EvidenceItem = {
      ...guideEvidence(),
      id: "ev-required",
      sourceType: "official",
      sourceUrl: "https://example.gov.cn/reservation",
      summary: "参观需要预约。",
    };
    const facts = buildVerifiedFacts([official]);
    expect(supportsClaim("reservation", "需要预约", facts)).toBe(true);
    expect(supportsClaim("reservation", "无需预约", facts)).toBe(false);
  });

  it("treats equivalent affirmative reservation wording as agreement", () => {
    const officialA: EvidenceItem = {
      ...guideEvidence(),
      id: "ev-required-a",
      sourceType: "official",
      sourceUrl: "https://example.gov.cn/a",
      summary: "参观需要预约。",
    };
    const officialB: EvidenceItem = {
      ...guideEvidence(),
      id: "ev-required-b",
      sourceType: "official",
      sourceUrl: "https://example.gov.cn/b",
      summary: "入场必须提前预约。",
    };
    const facts = buildVerifiedFacts([officialA, officialB]);
    expect(facts).toContainEqual(expect.objectContaining({ kind: "reservation" }));
  });

  it("accepts precise facts backed by an official verified fact", () => {
    const official: EvidenceItem = {
      ...guideEvidence(),
      id: "ev-official",
      sourceType: "official",
      sourceUrl: "https://example.gov.cn/official",
      summary: "开放时间 10:00–19:00。",
    };
    const facts = buildVerifiedFacts([official]);
    expect(facts).toContainEqual(expect.objectContaining({ kind: "opening_hours", authority: "official" }));
    expect(supportsClaim("opening_hours", "10:00–19:00", facts)).toBe(true);

    const guide = makeGuide({ reservationChecklist: ["官方开放时间：10:00–19:00"] });
    const verification = verifyDetailedGuide(guide, {
      state: makeState(),
      allowedPlaceNames: ["南锣鼓巷"],
      evidence: [official],
      verifiedFacts: facts,
    });
    expect(verification.ok).toBe(true);
  });

  it("keeps real weather and AMap route results accepted", () => {
    const guide = makeGuide({
      days: [{
        date: "2099-01-01",
        title: "南锣鼓巷 第 1 天",
        weather: { date: "2099-01-01", status: "available", description: "晴", advice: "适合出行", source: "amap" },
        segments: [
          { startTime: "09:30", title: "前往南锣鼓巷", placeName: "南锣鼓巷", description: "先确认官方信息。", evidenceIds: ["weather-2099-01-01"], route: { id: "amap-transit", mode: "subway", title: "公共交通", durationMinutes: 28, costText: "约 4 元", detail: "高德路线", source: "amap" } },
        ],
      }],
      map: { state: "live", note: "高德已返回真实起终点路线。", routes: [{ id: "amap-transit", mode: "subway", title: "公共交通", durationMinutes: 28, costText: "约 4 元", detail: "高德路线", source: "amap" }] },
    });
    const weather: EvidenceItem = { id: "weather-2099-01-01", provider: "weather", sourceType: "weather", title: "天气预报", summary: "晴", retrievedAt: "2099-01-01T00:00:00.000Z", claims: [], relatedPlaceNames: ["南锣鼓巷"] };
    const verification = verifyDetailedGuide(guide, {
      state: makeState(),
      allowedPlaceNames: ["南锣鼓巷"],
      evidence: [weather],
      verifiedFacts: [],
    });
    expect(verification.ok).toBe(true);
  });

  it("extracts facts that require verification", () => {
    expect(extractPreciseClaims("开放时间 10:00–19:00")).toEqual([{ kind: "opening_hours", claim: "10:00–19:00" }]);
    expect(extractPreciseClaims("门票约 60 元，需要预约。")).toEqual([
      { kind: "ticket_price", claim: "60 元" },
      { kind: "reservation", claim: "需要预约" },
    ]);
  });
});
