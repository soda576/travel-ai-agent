import { describe, expect, it } from "vitest";
import { canUseAmapRoute } from "./mapService";

describe("canUseAmapRoute", () => {
  it("requires AMap-verified coordinates at both ends", () => {
    expect(canUseAmapRoute(
      { lat: 39.9, lng: 116.4, source: "amap" },
      { lat: 39.93, lng: 116.4, source: "amap" },
    )).toBe(true);
    expect(canUseAmapRoute(
      { lat: 39.9, lng: 116.4, source: "mock" },
      { lat: 39.93, lng: 116.4, source: "amap" },
    )).toBe(false);
  });
});
