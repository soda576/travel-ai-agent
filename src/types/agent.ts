import type { PlanSession, PlanSourceAudit } from "./planSession";
import type {
  BudgetLevel,
  PlanningField,
  PlanningPace,
  PlanningState,
  PartySize,
  TransportMode,
} from "./planningState";
import type { GeoPoint } from "./route";

export type AgentRunStage =
  | "understanding"
  | "planning"
  | "tool"
  | "verifying"
  | "composing"
  | "saving";

export type AgentRunEvent = {
  id: string;
  runId: string;
  sequence: number;
  stage: AgentRunStage;
  label: string;
  detail?: string;
  toolName?: string;
  source?: string;
  status: "running" | "ready" | "fallback" | "error";
  startedAt: string;
  completedAt?: string;
};

export type AgentRunPhase = "queued" | "running" | "succeeded" | "failed" | "cancelled" | "interrupted";

export type AgentRunSnapshot = {
  runId: string;
  conversationId: string;
  messageId: string;
  phase: AgentRunPhase;
  events: AgentRunEvent[];
  startedAt: string;
  updatedAt: string;
  resultMessageId?: string;
  error?: string;
};

export type AgentRequest = {
  conversationId: string;
  messageId: string;
  text: string;
  attachmentIds: string[];
  cityId: string;
  /** Optional during migration. Omitted requests retain the legacy one-shot contract. */
  action?: AgentTurnAction;
  planningState?: PlanningState;
};

export type AgentOption = {
  value: string;
  label: string;
  description?: string;
};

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

type AgentTurnMetadata = {
  planSession?: PlanSession;
  sourceAudit: PlanSourceAudit[];
  provider: string;
  model: string;
  generationSource: "ai" | "rules";
  mapState: "live" | "estimated" | "unavailable";
};

export type AgentTurnResult =
  | (AgentTurnMetadata & {
      version: "agent-turn.v2";
      kind: "clarification";
      planningState: PlanningState;
      question: AgentQuestion;
      replyMarkdown?: string;
    })
  | (AgentTurnMetadata & {
      version: "agent-turn.v2";
      kind: "confirmation";
      planningState: PlanningState;
      replyMarkdown?: string;
    })
  | (AgentTurnMetadata & {
      version: "agent-turn.v2";
      kind: "guide";
      planningState: PlanningState;
      planSession: PlanSession;
      evidence: EvidenceItem[];
      replyMarkdown: string;
      suggestedTitle?: string;
      detailedGuide?: import("./detailedGuide").DetailedGuide;
      verification?: {
        ok: boolean;
        errors: string[];
        warnings: string[];
        checkedAt: string;
        rewriteCount: number;
      };
    });

export type LegacyAgentResult = {
  version?: "agent-turn.v1";
  replyMarkdown: string;
  planSession?: PlanSession;
  sourceAudit: PlanSourceAudit[];
  suggestedTitle?: string;
  provider: string;
  model: string;
  generationSource: "ai" | "rules";
  mapState: "live" | "estimated" | "unavailable";
};

export type AgentResult = LegacyAgentResult | AgentTurnResult;

export const isAgentTurnResult = (value: AgentResult): value is AgentTurnResult =>
  value.version === "agent-turn.v2" && (value.kind === "clarification" || value.kind === "confirmation" || value.kind === "guide");

export const isGuideResult = (value: AgentResult): value is Extract<AgentTurnResult, { kind: "guide" }> | LegacyAgentResult =>
  !isAgentTurnResult(value) || value.kind === "guide";

export type PlanningStateFieldValues = {
  partySize: PartySize;
  transportMode: TransportMode;
  budgetLevel: BudgetLevel;
  pace: PlanningPace;
};

export interface AgentRuntime {
  run(request: AgentRequest, emit: (event: AgentRunEvent) => void, signal?: AbortSignal): Promise<AgentResult>;
}
