import type { TimelineItem, RouteOption, GeoPoint } from "./route";

export type PlanGenerationSource = "ai" | "rules";
export type PlanMapState = "live" | "estimated" | "unavailable";

export type PlanSourceKind =
  | "user"
  | "curated"
  | "osm"
  | "amap"
  | "weather"
  | "llm"
  | "rules"
  | "localStorage"
  | "supabase";

export type PlanSourceStatus = "ready" | "fallback" | "missing-config" | "error";

export type PlanSourceAudit = {
  id: string;
  label: string;
  source: PlanSourceKind;
  status: PlanSourceStatus;
  detail: string;
};

export type PlanSession = {
  id: string;
  cityId: string;
  destination: string;
  origin: string;
  date: string;
  endDate?: string;
  companion: string;
  budgetLevel: string;
  mode: "parse" | "search" | "manual";
  theme: string;
  candidatePlaceNames: string[];
  selectedPlaceIds: string[];
  summary: string;
  weatherAdvice: string;
  budgetText: string;
  timeline: TimelineItem[];
  transportOptions: RouteOption[];
  sourceAudit: PlanSourceAudit[];
  generatedAt: string;
  updatedAt: string;
  persistence: "local" | "supabase";
  originPoint?: GeoPoint;
  destinationPoint?: GeoPoint;
  generationSource?: PlanGenerationSource;
  provider?: string;
  model?: string;
  mapState?: PlanMapState;
};
