import { describe, expect, it } from "vitest";
import { listFeaturedPlaces } from "./featuredPlaceService";

describe("featuredPlaceService", () => {
  it("prioritizes curated Beijing landmarks and excludes review-only noise", () => {
    const places = listFeaturedPlaces("beijing", 12);
    const names = places.map((place) => place.name);

    expect(places.length).toBeGreaterThan(0);
    expect(places.every((place) => place.curationStatus === "curated")).toBe(true);
    expect(names.slice(0, 10)).toEqual(expect.arrayContaining([
      "故宫博物院",
      "天安门广场",
      "天坛公园",
      "颐和园",
      "八达岭长城",
      "慕田峪长城",
      "国家博物馆",
    ]));
    expect(names).not.toEqual(expect.arrayContaining(["埃菲尔铁塔", "曼谷大皇宫", "泰姬陵"]));
  });
});
