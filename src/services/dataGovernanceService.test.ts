import { describe, expect, it } from "vitest";
import type { Place } from "../types/place";
import { dataGovernanceService } from "./dataGovernanceService";

describe("dataGovernanceService", () => {
  it("returns curated audit badge for manually verified places", () => {
    const curatedPlace: Place = {
      id: "curated-1",
      name: "故宫博物院",
      cityId: "beijing",
      district: "东城区",
      address: "景山前街4号",
      categories: ["博物馆"],
      tags: ["打卡", "历史"],
      description: "明清皇宫",
      recommendation: "提前预约门票",
      bestFor: ["大众"],
      suitableWeather: ["晴天"],
      suitableTime: ["上午"],
      estimatedDurationHours: 4,
      estimatedCostLevel: "medium",
      estimatedCostText: "门票60元",
      indoorOutdoor: "mixed",
      crowdLevel: "high",
      reservationRequired: true,
      openingHoursText: "08:30-17:00",
      curationStatus: "curated",
    };

    const audit = dataGovernanceService.getAuditBadge(curatedPlace);
    expect(audit.isCurated).toBe(true);
    expect(audit.badgeText).toContain("人工复核精选");
    expect(audit.requiresVerificationNote).toBe(false);
  });

  it("returns OSM candidate badge and copyright attribution for unverified OpenStreetMap POIs", () => {
    const osmPlace: Place = {
      id: "osm-node-12345",
      name: "胡同隐秘咖啡角",
      cityId: "beijing",
      district: "东城区",
      address: "胡同深处",
      categories: ["咖啡"],
      tags: ["待复核"],
      description: "来自 OpenStreetMap 候选",
      recommendation: "建议实地核查营业时间",
      bestFor: ["探索"],
      suitableWeather: ["晴天"],
      suitableTime: ["下午"],
      estimatedDurationHours: 1,
      estimatedCostLevel: "low",
      estimatedCostText: "消费自理",
      indoorOutdoor: "indoor",
      crowdLevel: "low",
      reservationRequired: false,
      openingHoursText: "详见现场公示",
      curationStatus: "needsReview",
    };

    const audit = dataGovernanceService.getAuditBadge(osmPlace);
    expect(audit.isCurated).toBe(false);
    expect(audit.badgeText).toContain("OpenStreetMap 开放候选");
    expect(audit.requiresVerificationNote).toBe(true);
    expect(audit.attributionText).toContain("OpenStreetMap contributors");
  });
});
