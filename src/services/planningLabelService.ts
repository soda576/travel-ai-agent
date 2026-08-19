/** Shared enum -> display label mapping used by confirmation card and guide. */
const partySizeLabels: Record<string, string> = {
  solo: "1 人",
  twoToThree: "2–3 人",
  fourToFive: "4–5 人",
  sixPlus: "6 人以上",
};

const transportModeLabels: Record<string, string> = {
  transit: "公共交通",
  driving: "驾车",
  taxi: "打车",
  walking: "步行优先",
};

const budgetLevelLabels: Record<string, string> = {
  under100: "100 元内",
  "100to300": "100–300 元",
  "300to500": "300–500 元",
  unlimited: "不限预算",
};

const paceLabels: Record<string, string> = {
  relaxed: "轻松留白",
  balanced: "均衡安排",
  packed: "尽量多逛",
};

const planningLabel = (value: string | undefined, map: Record<string, string>, fallback = "未填写"): string =>
  value && value in map ? map[value] : fallback;

export const partySizeLabel = (value: string | undefined) => planningLabel(value, partySizeLabels);
export const transportModeLabel = (value: string | undefined) => planningLabel(value, transportModeLabels);
export const budgetLevelLabel = (value: string | undefined) => planningLabel(value, budgetLevelLabels, "不限预算");
export const paceLabel = (value: string | undefined) => planningLabel(value, paceLabels, "均衡安排");
