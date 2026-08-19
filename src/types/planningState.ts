import type { GeoPoint } from "./route";

export type PartySize = "solo" | "twoToThree" | "fourToFive" | "sixPlus";
export type TransportMode = "transit" | "driving" | "taxi" | "walking";
export type BudgetLevel = "under100" | "100to300" | "300to500" | "unlimited";
export type PlanningPace = "relaxed" | "balanced" | "packed";

export type PlanningField =
  | "destination"
  | "partySize"
  | "dateRange"
  | "origin"
  | "transportMode"
  | "budgetLevel"
  | "preferences"
  | "pace";

export type PlanningState = {
  destination?: string;
  destinationCandidateId?: string;
  destinationPoint?: GeoPoint;
  partySize?: PartySize;
  startDate?: string;
  endDate?: string;
  origin?: string;
  originPoint?: GeoPoint;
  transportMode?: TransportMode;
  budgetLevel?: BudgetLevel;
  preferences: string[];
  pace?: PlanningPace;
  missingFields: PlanningField[];
  confirmed: boolean;
  revision: number;
};

export const createEmptyPlanningState = (): PlanningState => ({
  preferences: [],
  missingFields: ["destination", "partySize", "dateRange", "origin", "transportMode"],
  confirmed: false,
  revision: 0,
});

export const isCompleteDateRange = (state: Pick<PlanningState, "startDate" | "endDate">) =>
  Boolean(state.startDate && state.endDate && state.startDate <= state.endDate);

export const getMissingPlanningFields = (state: PlanningState): PlanningField[] => {
  const missing: PlanningField[] = [];
  if (!state.destination?.trim()) missing.push("destination");
  if (!state.partySize) missing.push("partySize");
  if (!isCompleteDateRange(state)) missing.push("dateRange");
  if (!state.origin?.trim() || state.originPoint?.source !== "amap") missing.push("origin");
  if (!state.transportMode) missing.push("transportMode");
  return missing;
};

export const normalizePlanningState = (value?: Partial<PlanningState> | null): PlanningState => {
  const base = createEmptyPlanningState();
  const state: PlanningState = {
    ...base,
    ...(value ?? {}),
    preferences: Array.isArray(value?.preferences)
      ? [...new Set(value.preferences.filter((item): item is string => typeof item === "string" && item.trim().length > 0))]
      : [],
    confirmed: value?.confirmed === true,
    revision: Number.isFinite(value?.revision) ? Math.max(0, Number(value?.revision)) : 0,
    missingFields: [],
  };
  state.missingFields = getMissingPlanningFields(state);
  return state;
};
