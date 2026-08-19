import { describe, expect, it } from "vitest";
import type { Place } from "../types/place";
import { buildExploreMarkerModels, isMapEligiblePlace } from "./exploreMarkerService";

const place = (id: string, patch: Partial<Place> = {}): Place => ({
  id,
  name: id,
  cityId: "beijing",
  district: "东城区",
  address: "北京市东城区",
  lat: 39.9,
  lng: 116.4,
  categories: ["景点"],
  tags: [],
  description: "测试地点",
  recommendation: "测试推荐",
  bestFor: [],
  suitableWeather: [],
  suitableTime: [],
  estimatedDurationHours: 2,
  estimatedCostLevel: "low",
  estimatedCostText: "以现场为准",
  indoorOutdoor: "mixed",
  crowdLevel: "medium",
  reservationRequired: false,
  openingHoursText: "以现场为准",
  curationStatus: "curated",
  ...patch,
});

describe("explore marker models", () => {
  it("keeps only finite, non-estimated coordinates and marks the selected place", () => {
    const forbiddenCity = place("forbidden-city", { name: "故宫博物院", verificationSource: "高德 POI 核验" });
    const amapTiananmen = place("amap-tiananmen", { name: "天安门广场", curationStatus: "amapCandidate", verificationSource: "amap poi" });
    const estimated = place("estimated-place", { verificationSource: "estimated coordinate" });
    const missingCoordinate = place("missing-coordinate", { lat: undefined, lng: undefined });

    expect(buildExploreMarkerModels([forbiddenCity, amapTiananmen, estimated, missingCoordinate], "forbidden-city", new Set(), 30)).toEqual([
      expect.objectContaining({ placeId: "forbidden-city", selected: true, label: "故宫博物院" }),
      expect.objectContaining({ placeId: "amap-tiananmen", selected: false }),
    ]);
    expect(isMapEligiblePlace(estimated)).toBe(false);
    expect(isMapEligiblePlace(missingCoordinate)).toBe(false);
  });

  it("caps valid markers at the requested limit", () => {
    const validPlaces = Array.from({ length: 40 }, (_, index) => place(`place-${index}`, { verificationSource: "高德 POI 核验" }));
    expect(buildExploreMarkerModels(validPlaces, undefined, new Set(), 30)).toHaveLength(30);
  });
});
