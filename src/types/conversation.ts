import type { PlanSourceAudit } from "./planSession";
import type { AgentTurnResult } from "./agent";
import type { PlanningState } from "./planningState";

export type ConversationStatus = "planning" | "needs_confirmation" | "saved" | "completed";

export type Conversation = {
  id: string;
  title: string;
  cityId: string;
  status: ConversationStatus;
  latestPlanSessionId?: string;
  createdAt: string;
  updatedAt: string;
  persistence: "local" | "supabase";
  planningState?: PlanningState;
  currentStep?: string;
};

export type ConversationMessage = {
  id: string;
  conversationId: string;
  role: "user" | "assistant" | "system";
  kind: "text" | "guide" | "status" | "question" | "confirmation";
  content: string;
  attachmentIds: string[];
  sourceAudit: PlanSourceAudit[];
  createdAt: string;
  planSessionId?: string;
  planSessionSnapshot?: import("./planSession").PlanSession;
  structuredPayload?: AgentTurnResult;
};

export type ConversationAttachment = {
  id: string;
  conversationId: string;
  name: string;
  mimeType: string;
  size: number;
  sourceType: "file" | "link" | "text";
  sourceUrl?: string;
  extractedText?: string;
  summary?: string;
  status: "ready" | "processing" | "unsupported" | "error";
};
