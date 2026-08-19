import { describe, expect, it, vi } from "vitest";

vi.mock("./poiSearchService", () => ({
  poiSearchService: {
    search: vi.fn(async () => ({ curated: [], poiCandidates: [] })),
  },
}));

vi.mock("./mapService", () => ({
  mapService: {
    geocode: vi.fn(async () => ({
      lat: 39.915,
      lng: 116.304,
      label: "北京市海淀区首都师范大学",
      source: "amap",
    })),
  },
}));

import { searchLocationCandidates } from "./locationCandidateService";

describe("searchLocationCandidates", () => {
  it("uses AMap geocoding as a real-coordinate fallback for any free-text place", async () => {
    const candidates = await searchLocationCandidates("首都师范大学", "beijing");

    expect(candidates).toEqual([{
      candidateId: "amap-geocode-首都师范大学",
      label: "北京市海淀区首都师范大学",
      address: "北京市海淀区首都师范大学",
      point: {
        lat: 39.915,
        lng: 116.304,
        label: "北京市海淀区首都师范大学",
        source: "amap",
      },
      source: "amap",
      confidence: "medium",
    }]);
  });
});
