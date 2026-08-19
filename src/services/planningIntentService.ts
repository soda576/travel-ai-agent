import { placeService } from "./placeService";
import { supabaseFunctionHeaders } from "./supabaseClient";

const PENDING_INTENT_KEY = "travel.pendingPlanningIntent";
const companionValues = ["一个人", "情侣", "朋友", "家人", "亲子"] as const;
const budgetValues = ["any", "free", "under100", "100to300", "over300"] as const;
const preferenceValues = ["轻松", "拍照", "吃喝", "小众", "省钱", "情侣", "朋友", "雨天备用", "避开人多"] as const;
const missingFieldValues = ["date", "companion", "budgetLevel"] as const;
type CompanionValue = typeof companionValues[number];
type BudgetValue = typeof budgetValues[number];
type PreferenceValue = typeof preferenceValues[number];
type MissingFieldValue = typeof missingFieldValues[number];

export type PlanningIntent = {
  destinationQuery: string;
  cityId: string;
  companion?: CompanionValue;
  budgetLevel?: BudgetValue;
  preferences: PreferenceValue[];
  missingFields: MissingFieldValue[];
  confidence: number;
};

type PlanningIntentServiceOptions = {
  apiBaseUrl?: string;
  fetcher?: typeof fetch;
  headers?: Record<string, string>;
};

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
const provider = (import.meta.env.VITE_LLM_PROVIDER as string | undefined) ?? "deepseek";

const hasDatePhrase = (input: string) => /今天|明天|后天|周末|下周|\d{1,2}[月/\-.]\d{1,2}|\d{1,2}日/.test(input);

const getCompanion = (input: string): PlanningIntent["companion"] => {
  if (/情侣|恋人|对象/.test(input)) return "情侣";
  if (/亲子|孩子|儿童|宝宝/.test(input)) return "亲子";
  if (/家人|父母|家庭|长辈/.test(input)) return "家人";
  if (/一个人|独自|自己|单人/.test(input)) return "一个人";
  if (/朋友|同学|同事|两个人|2个人/.test(input)) return "朋友";
  return undefined;
};

const getBudgetLevel = (input: string): PlanningIntent["budgetLevel"] => {
  if (/免费|不花钱/.test(input)) return "free";
  if(/(?:300|三百)\s*(?:元|块)?\s*(?:以上|起)/.test(input)) return "over300";
  if (/(?:100|一百)\s*(?:元|块)?\s*(?:以内|内|以下)/.test(input)) return "under100";
  if (/(?:100|一百|200|两百|300|三百)\s*(?:元|块)?/.test(input)) return "100to300";
  return undefined;
};

const getPreferences = (input: string): PlanningIntent["preferences"] => preferenceValues.filter((tag) => {
  if (tag === "雨天备用") return input.includes(tag) || input.includes("雨天");
  if (tag === "避开人多") return input.includes(tag) || input.includes("人少");
  if (tag === "轻松") return input.includes(tag) || input.includes("放松");
  if (tag === "吃喝") return input.includes(tag) || /美食|吃饭|吃吃喝喝/.test(input);
  if (tag === "省钱") return input.includes(tag) || /便宜|低预算/.test(input);
  return input.includes(tag);
});

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? value as Record<string, unknown> : {};

const normalizeIntent = (value: unknown, cityId: string): PlanningIntent | undefined => {
  const record = asRecord(value);
  const destinationQuery = typeof record.destinationQuery === "string" ? record.destinationQuery.trim().slice(0, 80) : "";
  if (!destinationQuery) return undefined;
  const companion = companionValues.includes(record.companion as CompanionValue)
    ? record.companion as CompanionValue
    : undefined;
  const budgetLevel = budgetValues.includes(record.budgetLevel as BudgetValue)
    ? record.budgetLevel as BudgetValue
    : undefined;
  const preferences = Array.isArray(record.preferences)
    ? [...new Set(record.preferences.filter((item): item is PlanningIntent["preferences"][number] =>
      typeof item === "string" && preferenceValues.includes(item as PlanningIntent["preferences"][number]),
    ))]
    : [];
  const missingFields = Array.isArray(record.missingFields)
    ? [...new Set(record.missingFields.filter((item): item is PlanningIntent["missingFields"][number] =>
      typeof item === "string" && missingFieldValues.includes(item as PlanningIntent["missingFields"][number]),
    ))]
    : [];
  const confidence = Number(record.confidence);
  return {
    destinationQuery,
    cityId,
    ...(companion ? { companion } : {}),
    ...(budgetLevel ? { budgetLevel } : {}),
    preferences,
    missingFields,
    confidence: Number.isFinite(confidence) ? Math.max(0, Math.min(1, confidence)) : 0,
  };
};

export const fallbackIntent = (input: string, cityId: string): PlanningIntent => {
  const companion = getCompanion(input);
  const budgetLevel = getBudgetLevel(input);
  return {
    destinationQuery: input.trim().slice(0, 80),
    cityId,
    ...(companion ? { companion } : {}),
    ...(budgetLevel ? { budgetLevel } : {}),
    preferences: getPreferences(input),
    missingFields: [
      ...(hasDatePhrase(input) ? [] : ["date" as const]),
      ...(companion ? [] : ["companion" as const]),
      ...(budgetLevel ? [] : ["budgetLevel" as const]),
    ],
    confidence: 0,
  };
};

export const extractLocalPlanningIntent = (input: string, cityId: string): PlanningIntent | undefined => {
  const compactInput = input.replace(/\s+/g, "");
  const matchedPlace = placeService
    .listPlaces(cityId)
    .filter((place) => place.curationStatus === "curated")
    .flatMap((place) => {
      const aliases = [
        place.name,
        ...(place.aliases ?? []),
        place.name.replace(/(博物院|公园|景区|艺术区|中心)$/, ""),
      ].filter((name) => name.length >= 2);
      return aliases.map((name) => ({ place, name }));
    })
    .filter(({ name }) => compactInput.includes(name.replace(/\s+/g, "")))
    .sort((left, right) => right.name.length - left.name.length)[0]?.place;
  if (!matchedPlace) return undefined;

  const companion = getCompanion(input);
  const budgetLevel = getBudgetLevel(input);
  return {
    destinationQuery: matchedPlace.name,
    cityId,
    ...(companion ? { companion } : {}),
    ...(budgetLevel ? { budgetLevel } : {}),
    preferences: getPreferences(input),
    missingFields: [
      ...(hasDatePhrase(input) ? [] : ["date" as const]),
      ...(companion ? [] : ["companion" as const]),
      ...(budgetLevel ? [] : ["budgetLevel" as const]),
    ],
    confidence: 1,
  };
};

export const createPlanningIntentService = (options: PlanningIntentServiceOptions = {}) => {
  const endpoint = options.apiBaseUrl ?? apiBaseUrl;
  const fetcher = options.fetcher ?? fetch;
  const headers = options.headers ?? supabaseFunctionHeaders;

  return {
    async resolve(input: string, cityId: string): Promise<PlanningIntent> {
      const local = extractLocalPlanningIntent(input, cityId);
      if (local) return local;

      const fallback = fallbackIntent(input, cityId);
      if (!endpoint || !fallback.destinationQuery) return fallback;
      try {
        const response = await fetcher(`${endpoint}/llm-proxy`, {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "planning-intent",
            provider,
            intentText: fallback.destinationQuery,
            cityId,
          }),
        });
        if (!response.ok) return fallback;
        const data = await response.json() as { result?: unknown };
        return normalizeIntent(data.result, cityId) ?? fallback;
      } catch {
        return fallback;
      }
    },
    savePending(intent: PlanningIntent): void {
      if (typeof window === "undefined") return;
      const structuredIntent = normalizeIntent(intent, intent.cityId);
      if (!structuredIntent || structuredIntent.confidence <= 0) return;
      sessionStorage.setItem(PENDING_INTENT_KEY, JSON.stringify(structuredIntent));
    },
    consumePending(): PlanningIntent | undefined {
      if (typeof window === "undefined") return undefined;
      const stored = sessionStorage.getItem(PENDING_INTENT_KEY);
      sessionStorage.removeItem(PENDING_INTENT_KEY);
      if (!stored) return undefined;
      try {
        const parsed = JSON.parse(stored) as { cityId?: unknown };
        return normalizeIntent(parsed, typeof parsed.cityId === "string" ? parsed.cityId : "beijing");
      } catch {
        return undefined;
      }
    },
  };
};

export const planningIntentService = createPlanningIntentService();
