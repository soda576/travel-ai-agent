export type PlanningIntent = {
  destinationQuery: string;
  cityId: string;
  companion?: "一个人" | "情侣" | "朋友" | "家人" | "亲子";
  budgetLevel?: "any" | "free" | "under100" | "100to300" | "over300";
  preferences: string[];
  missingFields: Array<"date" | "companion" | "budgetLevel">;
  confidence: number;
};

const companionValues = ["一个人", "情侣", "朋友", "家人", "亲子"] as const;
const budgetValues = ["any", "free", "under100", "100to300", "over300"] as const;
const preferenceValues = ["轻松", "拍照", "吃喝", "小众", "省钱", "情侣", "朋友", "雨天备用", "避开人多"] as const;
const missingFieldValues = ["date", "companion", "budgetLevel"] as const;

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? value as Record<string, unknown> : {};

const normalizeCompanion = (value: unknown): PlanningIntent["companion"] => {
  if (companionValues.includes(value as typeof companionValues[number])) return value as PlanningIntent["companion"];
  if (typeof value !== "string") return undefined;
  if (/情侣|恋人|对象/.test(value)) return "情侣";
  if (/亲子|孩子|儿童|宝宝/.test(value)) return "亲子";
  if (/家人|父母|家庭|长辈/.test(value)) return "家人";
  if (/一个人|独自|自己|单人/.test(value)) return "一个人";
  if (/两个人|朋友|同学|同事|多人/.test(value)) return "朋友";
  return undefined;
};

const normalizeBudgetLevel = (value: unknown): PlanningIntent["budgetLevel"] => {
  if (budgetValues.includes(value as typeof budgetValues[number])) return value as PlanningIntent["budgetLevel"];
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  const text = String(value);
  if (/免费/.test(text)) return "free";
  const amount = Number(text.match(/\d+(?:\.\d+)?/)?.[0]);
  if (!Number.isFinite(amount)) return undefined;
  if (amount === 0) return "free";
  if (amount < 100) return "under100";
  if (amount <= 300) return "100to300";
  return "over300";
};

const supportedPreferences = (value: unknown) => {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is string =>
    typeof item === "string" && preferenceValues.includes(item as typeof preferenceValues[number]),
  ))];
};

const supportedMissingFields = (value: unknown): PlanningIntent["missingFields"] => {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is PlanningIntent["missingFields"][number] =>
    typeof item === "string" && missingFieldValues.includes(item as typeof missingFieldValues[number]),
  ))];
};

const clampConfidence = (value: unknown) => {
  const confidence = Number(value);
  if (!Number.isFinite(confidence)) return 0;
  return Math.max(0, Math.min(1, confidence));
};

export const validatePlanningIntent = (value: unknown, cityId: string): PlanningIntent => {
  const record = asRecord(value);
  const destinationQuery = String(record.destinationQuery ?? "").trim().slice(0, 80);
  if (!destinationQuery) throw new Error("destinationQuery is required");

  const companion = normalizeCompanion(record.companion);
  const budgetLevel = normalizeBudgetLevel(record.budgetLevel);
  return {
    destinationQuery,
    cityId,
    ...(companion ? { companion } : {}),
    ...(budgetLevel ? { budgetLevel } : {}),
    preferences: supportedPreferences(record.preferences),
    missingFields: supportedMissingFields(record.missingFields),
    confidence: clampConfidence(record.confidence),
  };
};

export const planningIntentSchemaInstruction = `返回 JSON:
{
  "destinationQuery": "用户想去的地点或区域，最多 80 字",
  "companion": "一个人|情侣|朋友|家人|亲子，可省略",
  "budgetLevel": "any|free|under100|100to300|over300，可省略",
  "preferences": ["仅可使用：轻松、拍照、吃喝、小众、省钱、情侣、朋友、雨天备用、避开人多"],
  "missingFields": ["仅可使用：date、companion、budgetLevel"],
  "confidence": "0 到 1 的数字"
}
不要返回 cityId、地点 ID、路线、票价或营业时间。`;
