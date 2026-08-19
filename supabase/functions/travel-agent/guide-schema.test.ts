import { describe, expect, it } from "vitest";
import { writeDetailedGuide, writeGuideWithOptionalLlm } from "./guide-writer-agent";
import { verifyDetailedGuide } from "./guide-verifier-agent";
import { emptyPlanningState } from "./contracts";

describe("detailed guide schema and verifier", () => {
  it("writes all required sections from confirmed inputs and evidence only", () => {
    const state = {
      ...emptyPlanningState(),
      destination: "南锣鼓巷",
      startDate: "2099-01-01",
      endDate: "2099-01-01",
      origin: "北京站",
      partySize: "twoToThree" as const,
      transportMode: "transit" as const,
      budgetLevel: "100to300" as const,
      pace: "balanced" as const,
    };
    const guide = writeDetailedGuide({
      state,
      allowedPlaceNames: ["南锣鼓巷"],
      evidence: [],
      weatherByDate: [{ date: "2099-01-01", status: "forecast-unavailable", description: "暂无可靠预报", advice: "临近出发确认", source: "unavailable" }],
      routes: [],
      mapState: "unavailable",
      sourceAudit: [],
    });
    expect(guide.schemaVersion).toBe("detailed-guide.v1");
    expect(guide.days).toHaveLength(1);
    expect(guide.reservationChecklist).toBeDefined();
    expect(guide.budgetBreakdown).toBeDefined();
    expect(guide.map.state).toBe("unavailable");
  });

  it("rejects a guide with a place outside the verified allowlist", () => {
    const state = { ...emptyPlanningState(), destination: "南锣鼓巷", startDate: "2099-01-01", endDate: "2099-01-01" };
    const guide = writeDetailedGuide({ state, allowedPlaceNames: ["南锣鼓巷"], evidence: [], weatherByDate: [], routes: [], mapState: "unavailable", sourceAudit: [] });
    guide.days[0].segments[0].placeName = "未核验商户";
    const verification = verifyDetailedGuide(guide, { state, allowedPlaceNames: ["南锣鼓巷"], evidence: [] });
    expect(verification.ok).toBe(false);
    expect(verification.errors.join(" ")).toContain("allowlist");
  });

  it("falls back to the deterministic writer when the LLM returns an invalid schema", async () => {
    const state = { ...emptyPlanningState(), destination: "南锣鼓巷", startDate: "2099-01-01", endDate: "2099-01-01" };
    const result = await writeGuideWithOptionalLlm({ state, allowedPlaceNames: ["南锣鼓巷"], evidence: [], weatherByDate: [], routes: [], mapState: "unavailable", sourceAudit: [] }, async () => ({ result: { schemaVersion: "wrong" }, provider: "deepseek", model: "test" }));
    expect(result.generationSource).toBe("rules");
    expect(result.guide.schemaVersion).toBe("detailed-guide.v1");
  });

  it("rejects missing day segments and incomplete date coverage", () => {
    const state = {
      ...emptyPlanningState(),
      destination: "南锣鼓巷",
      startDate: "2099-01-01",
      endDate: "2099-01-02",
    };
    const guide = writeDetailedGuide({ state, allowedPlaceNames: ["南锣鼓巷"], evidence: [], weatherByDate: [], routes: [], mapState: "unavailable", sourceAudit: [] });
    guide.days.pop();
    const verification = verifyDetailedGuide(guide, { state, allowedPlaceNames: ["南锣鼓巷"], evidence: [] });
    expect(verification.ok).toBe(false);
    expect(verification.errors.join(" ")).toContain("date range");
  });
});
