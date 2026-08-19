import type { PlanMapState, PlanSourceAudit } from "./planSession";
import type { RouteOption } from "./route";
import type { WeatherInfo } from "./weather";

export type GuideDayWeather = {
  date: string;
  status: "available" | "forecast-unavailable" | "error";
  description?: string;
  minTemperatureC?: number;
  maxTemperatureC?: number;
  weather?: WeatherInfo;
  advice: string;
  source: "amap" | "rules" | "unavailable";
};

export type GuideTimelineSegment = {
  startTime: string;
  endTime?: string;
  title: string;
  placeName?: string;
  description: string;
  route?: RouteOption;
  evidenceIds: string[];
};

export type GuideDayPlan = {
  date: string;
  title: string;
  weather: GuideDayWeather;
  segments: GuideTimelineSegment[];
};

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
  days: GuideDayPlan[];
  diningAreaAdvice: string[];
  budgetBreakdown: Array<{ label: string; amountText: string; evidenceIds: string[] }>;
  alternatives: string[];
  pitfalls: string[];
  map: {
    state: PlanMapState;
    note: string;
    routes: RouteOption[];
  };
  sourceAudit: PlanSourceAudit[];
  generatedAt: string;
};
