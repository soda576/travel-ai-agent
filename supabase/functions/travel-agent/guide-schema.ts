import type { EvidenceItem, PlanningState, SourceAudit, VerifiedFact } from "./contracts.ts";
import type { RouteOption, WeatherDay } from "./weather-route-agent.ts";

export type DetailedGuide = {
  schemaVersion: "detailed-guide.v1";
  overview: string;
  confirmedInputs: {
    destination: string;
    startDate: string;
    endDate: string;
    partySize: string;
    origin: string;
    transportMode: string;
    budgetLevel: string;
    preferences: string[];
  };
  reservationChecklist: string[];
  days: Array<{
    date: string;
    title: string;
    weather: WeatherDay;
    segments: Array<{
      startTime: string;
      endTime?: string;
      title: string;
      placeName?: string;
      description: string;
      route?: RouteOption;
      evidenceIds: string[];
    }>;
  }>;
  diningAreaAdvice: string[];
  budgetBreakdown: Array<{ label: string; amountText: string; evidenceIds: string[] }>;
  alternatives: string[];
  pitfalls: string[];
  map: { state: "live" | "estimated" | "unavailable"; note: string; routes: RouteOption[] };
  sourceAudit: SourceAudit[];
  generatedAt: string;
};

export type GuideWriterInput = {
  state: PlanningState;
  allowedPlaceNames: string[];
  evidence: EvidenceItem[];
  weatherByDate: WeatherDay[];
  routes: RouteOption[];
  mapState: "live" | "estimated" | "unavailable";
  sourceAudit: SourceAudit[];
  verifiedFacts?: VerifiedFact[];
};

export const canonicalPlaceName = (value: string) => value.trim().replace(/\s+/g, "").toLowerCase();
