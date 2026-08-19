import { describe, expect, it, vi } from "vitest";
import { verifyDestination } from "./place-verification-agent";
import { emptyPlanningState } from "./contracts";

describe("Place Verification Agent", () => {
  it("prefers curated places but still geocodes the real destination", async () => {
    const state = { ...emptyPlanningState(), destination: "南锣鼓巷" };
    const gateway = vi.fn(async (kind: string) => kind === "places"
      ? { ok: true, body: { curated: [{ id: "curated-nanluo", name: "南锣鼓巷", address: "北京市东城区南锣鼓巷", nearby_place_names: ["鼓楼"] }], pois: [] } }
      : { ok: true, body: { geocodes: [{ location: "116.396,39.925", formatted_address: "北京市东城区南锣鼓巷" }] } });
    const result = await verifyDestination(state, "beijing", gateway);
    expect(result).toMatchObject({ status: "verified", place: { source: "curated", curationStatus: "curated" }, destinationPoint: { source: "amap" } });
    expect(result.allowedPlaceNames).toContain("鼓楼");
  });

  it("does not treat an unresolved candidate as a verified destination", async () => {
    const state = { ...emptyPlanningState(), destination: "不存在的地点" };
    const result = await verifyDestination(state, "beijing", async () => ({ ok: true, body: { curated: [], pois: [] } }));
    expect(result.status).toBe("fallback");
    expect(result.destinationPoint).toBeUndefined();
  });
});
