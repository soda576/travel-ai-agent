export type PartySize = "solo" | "twoToThree" | "fourToFive" | "sixPlus";
export type TransportMode = "transit" | "driving" | "taxi" | "walking";
export type BudgetLevel = "under100" | "100to300" | "300to500" | "unlimited";
export type PlanningPace = "relaxed" | "balanced" | "packed";
export type PlanningField = "destination" | "partySize" | "dateRange" | "origin" | "transportMode" | "budgetLevel" | "preferences" | "pace";

export type GeoPoint = { lat: number; lng: number; label?: string; source: "amap" | "mock" | "rules" };

export type PlanningState = {
  destination?: string;
  destinationCandidateId?: string;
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

export type AgentOption = { value: string; label: string; description?: string };
export type AgentQuestion = {
  field: PlanningField;
  type: "single-select" | "multi-select" | "date-range" | "location" | "confirmation";
  prompt: string;
  options?: AgentOption[];
  allowCustomText?: boolean;
};

export type AgentTurnAction =
  | { type: "message"; text: string }
  | { type: "select"; field: PlanningField; value: string | string[] }
  | { type: "date-range"; startDate: string; endDate: string }
  | { type: "location"; candidateId: string; label: string; point: GeoPoint }
  | { type: "confirm" }
  | { type: "edit"; field: PlanningField };

export type TravelAgentInput = {
  text?: unknown;
  cityId?: unknown;
  conversationId?: unknown;
  messageId?: unknown;
  attachmentIds?: unknown;
  action?: AgentTurnAction;
  planningState?: PlanningState;
};

export type SourceAudit = {
  id: string;
  label: string;
  source: string;
  status: "ready" | "fallback" | "missing-config" | "error";
  detail: string;
};

export type EvidenceItem = {
  id: string;
  provider: "serper" | "serpapi" | "tavily" | "curated" | "amap" | "weather";
  sourceType: "official" | "map" | "guide" | "weather" | "curated";
  title: string;
  summary: string;
  sourceUrl?: string;
  publishedAt?: string;
  retrievedAt: string;
  claims: string[];
  relatedPlaceNames: string[];
};

/**
 * A precise fact (opening hours, reservation requirement, ticket price) that
 * may be written into a guide. Only official sources or already-curated data
 * may produce these; ordinary search snippets cannot.
 */
export type VerifiedFact = {
  kind: "opening_hours" | "reservation" | "ticket_price";
  value: string;
  evidenceIds: string[];
  authority: "official" | "curated";
  checkedAt: string;
};

export type ProgressiveResult = {
  version: "agent-turn.v2";
  kind: "clarification" | "confirmation" | "guide";
  planningState: PlanningState;
  question?: AgentQuestion;
  replyMarkdown?: string;
  planSession?: Record<string, unknown>;
  evidence: EvidenceItem[];
  sourceAudit: SourceAudit[];
  provider: string;
  model: string;
  generationSource: "ai" | "rules";
  mapState: "live" | "estimated" | "unavailable";
  suggestedTitle?: string;
  detailedGuide?: unknown;
  verification?: {
    ok: boolean;
    errors: string[];
    warnings: string[];
    checkedAt: string;
    rewriteCount: number;
  };
};

export const emptyPlanningState = (): PlanningState => ({
  preferences: [],
  missingFields: ["destination", "partySize", "dateRange", "origin", "transportMode"],
  confirmed: false,
  revision: 0,
});
