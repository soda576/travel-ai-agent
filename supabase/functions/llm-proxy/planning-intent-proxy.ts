import { validatePlanningIntent, type PlanningIntent } from "./intent.ts";

type PlanningIntentInput = {
  intentText?: unknown;
  cityId?: unknown;
};

type PlanningIntentModelOutcome =
  | { type: "content"; content: string }
  | { type: "missing-key" | "upstream-failure"; error: string };

type PlanningIntentDecision = {
  status: 200;
  body: {
    schemaVersion: "planning-intent.v1";
    fallback: boolean;
    result: PlanningIntent;
    error?: string;
  };
};

export const getPlanningIntentText = (input: PlanningIntentInput) =>
  typeof input.intentText === "string" ? input.intentText.trim().slice(0, 80) : "";

const supportedCityIds = new Set([
  "beijing",
  "shanghai",
  "guangzhou",
  "shenzhen",
  "chengdu",
  "hangzhou",
  "nanjing",
  "chongqing",
  "xian",
  "tokyo",
  "seoul",
  "paris",
]);

export const resolvePlanningIntentCityId = (input: PlanningIntentInput) => {
  const cityId = typeof input.cityId === "string" ? input.cityId.trim().toLowerCase() : "";
  return supportedCityIds.has(cityId) ? cityId : "beijing";
};

const ruleIntent = (input: PlanningIntentInput): PlanningIntent => ({
  destinationQuery: getPlanningIntentText(input),
  cityId: resolvePlanningIntentCityId(input),
  preferences: [],
  missingFields: ["companion", "budgetLevel"],
  confidence: 0,
});

const safeParseJson = (text: string) => {
  const cleaned = text.trim().replace(/^```json/i, "").replace(/^```/, "").replace(/```$/, "").trim();
  return JSON.parse(cleaned);
};

const fallback = (input: PlanningIntentInput, error: string): PlanningIntentDecision => ({
  status: 200,
  body: {
    schemaVersion: "planning-intent.v1",
    fallback: true,
    error,
    result: ruleIntent(input),
  },
});

export const resolvePlanningIntentDecision = (
  input: PlanningIntentInput,
  outcome: PlanningIntentModelOutcome,
): PlanningIntentDecision => {
  if (outcome.type !== "content") return fallback(input, outcome.error);

  try {
    return {
      status: 200,
      body: {
        schemaVersion: "planning-intent.v1",
        fallback: false,
        result: validatePlanningIntent(safeParseJson(outcome.content), resolvePlanningIntentCityId(input)),
      },
    };
  } catch (error) {
    return fallback(input, error instanceof Error ? error.message : "LLM output schema validation failed");
  }
};
