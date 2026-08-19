import { describe, expect, it } from "vitest";
import {
  budgetLevelLabel,
  paceLabel,
  partySizeLabel,
  transportModeLabel,
} from "./planningLabelService";

describe("planningLabelService", () => {
  it("maps party size enums to display labels", () => {
    expect(partySizeLabel("solo")).toBe("1 人");
    expect(partySizeLabel("twoToThree")).toBe("2–3 人");
    expect(partySizeLabel("fourToFive")).toBe("4–5 人");
    expect(partySizeLabel("sixPlus")).toBe("6 人以上");
    expect(partySizeLabel(undefined)).toBe("未填写");
    expect(partySizeLabel("unknown")).toBe("未填写");
  });

  it("maps transport mode enums to display labels", () => {
    expect(transportModeLabel("transit")).toBe("公共交通");
    expect(transportModeLabel("driving")).toBe("驾车");
    expect(transportModeLabel("taxi")).toBe("打车");
    expect(transportModeLabel("walking")).toBe("步行优先");
    expect(transportModeLabel("transit2")).toBe("未填写");
  });

  it("maps budget level and pace enums with safe defaults", () => {
    expect(budgetLevelLabel("100to300")).toBe("100–300 元");
    expect(budgetLevelLabel("unlimited")).toBe("不限预算");
    expect(budgetLevelLabel(undefined)).toBe("不限预算");
    expect(paceLabel("balanced")).toBe("均衡安排");
    expect(paceLabel("relaxed")).toBe("轻松留白");
    expect(paceLabel(undefined)).toBe("均衡安排");
  });

  it("never leaks protocol enum values as labels", () => {
    const values = [partySizeLabel("twoToThree"), transportModeLabel("transit"), budgetLevelLabel("100to300"), paceLabel("packed")].join(" ");
    expect(values).not.toContain("twoToThree");
    expect(values).not.toContain("transit");
    expect(values).not.toContain("100to300");
  });
});
