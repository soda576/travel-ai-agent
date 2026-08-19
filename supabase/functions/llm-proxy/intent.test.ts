import { expect, it } from "vitest";
import { validatePlanningIntent } from "./intent";

it("keeps only supported planning fields and city", () => {
  expect(validatePlanningIntent({
    destinationQuery: "南锣鼓巷",
    cityId: "shanghai",
    companion: "两个人",
    budgetLevel: "200 元",
    preferences: ["拍照", "拍照", "未知标签"],
    missingFields: ["date", "unknown"],
    confidence: 3,
  }, "beijing")).toEqual({
    destinationQuery: "南锣鼓巷",
    cityId: "beijing",
    companion: "朋友",
    budgetLevel: "100to300",
    preferences: ["拍照"],
    missingFields: ["date"],
    confidence: 1,
  });
});

it("rejects an intent without a usable destination query", () => {
  expect(() => validatePlanningIntent({ destinationQuery: "" }, "beijing")).toThrow("destinationQuery");
});
