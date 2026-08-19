import type { AgentQuestion, PlanningField, PlanningState } from "./contracts.ts";

export const questionForField = (field: PlanningField): AgentQuestion => {
  if (field === "partySize") return { field, type: "single-select", prompt: "这次几个人出行？", options: [
    { value: "solo", label: "1 人" },
    { value: "twoToThree", label: "2–3 人" },
    { value: "fourToFive", label: "4–5 人" },
    { value: "sixPlus", label: "6 人以上" },
  ] };
  if (field === "dateRange") return { field, type: "date-range", prompt: "准备哪天出发？可以选择一天或一段日期。" };
  if (field === "origin") return { field, type: "location", prompt: "从哪里出发？请选择真实地点候选，未核验前不会用于路线。", allowCustomText: true };
  if (field === "transportMode") return { field, type: "single-select", prompt: "更偏好哪种出行方式？", options: [
    { value: "transit", label: "公共交通" }, { value: "driving", label: "驾车" }, { value: "taxi", label: "打车" }, { value: "walking", label: "步行优先" },
  ] };
  if (field === "budgetLevel") return { field, type: "single-select", prompt: "这次人均预算大概是多少？", options: [
    { value: "under100", label: "100 元内" }, { value: "100to300", label: "100–300 元" }, { value: "300to500", label: "300–500 元" }, { value: "unlimited", label: "不限预算" },
  ] };
  if (field === "pace") return { field, type: "single-select", prompt: "希望行程节奏怎样？", options: [
    { value: "relaxed", label: "轻松留白" }, { value: "balanced", label: "均衡安排" }, { value: "packed", label: "尽量多逛" },
  ] };
  if (field === "preferences") return { field, type: "multi-select", prompt: "有什么偏好吗？可多选，也可以不限。", options: [
    { value: "拍照", label: "拍照出片" }, { value: "吃喝", label: "吃喝探索" }, { value: "室内", label: "室内优先" }, { value: "避开人多", label: "避开人多" }, { value: "小众", label: "小众安静" },
  ] };
  return { field, type: "location", prompt: "想去哪里玩？" };
};

const text = (value: unknown) => typeof value === "string" ? value : "";
const label = (value: string | undefined, values: Record<string, string>) => values[value ?? ""] ?? "未确认";

export const confirmationMarkdown = (state: PlanningState) => [
  "### 已收集出行条件，请确认",
  "",
  `- 目的地：${state.destination ?? "未确认"}`,
  `- 人数：${label(state.partySize, { solo: "1 人", twoToThree: "2–3 人", fourToFive: "4–5 人", sixPlus: "6 人以上" })}`,
  `- 日期：${state.startDate ?? "未确认"}${state.endDate && state.endDate !== state.startDate ? ` 至 ${state.endDate}` : ""}`,
  `- 出发地：${state.origin ?? "未确认"}`,
  `- 交通：${label(state.transportMode, { transit: "公共交通", driving: "驾车", taxi: "打车", walking: "步行优先" })}`,
  `- 预算：${label(state.budgetLevel, { under100: "100 元内", "100to300": "100–300 元", "300to500": "300–500 元", unlimited: "不限预算" })}`,
  `- 节奏：${label(state.pace, { relaxed: "轻松留白", balanced: "均衡安排", packed: "尽量多逛" })}`,
  `- 偏好：${state.preferences.length ? state.preferences.join("、") : "不限"}`,
  "",
  "确认后我才会开始检索、核验路线和生成攻略。",
].join("\n");

export const safeText = text;
