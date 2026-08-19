import type { AgentRequest, AgentTurnResult } from "../types/agent";
import type { Conversation, ConversationMessage } from "../types/conversation";
import type { Place } from "../types/place";
import type { PlanningState } from "../types/planningState";
import { advanceClarification } from "./agentRuntimeService";
import { conversationService } from "./conversationService";

type ConversationStore = Pick<typeof conversationService,
  "addMessage" | "create" | "get" | "getMessages" | "rollbackConversationGraph" | "updatePlanningState"
>;

export type ExplorePlanningHandoffInput = {
  place: Place;
  cityId: string;
};

export type ExplorePlanningHandoffResult = {
  conversationId: string;
  planningState: PlanningState;
};

export class ExplorePlanningHandoffError extends Error {
  constructor(message: string, readonly cause?: unknown) {
    super(message);
    this.name = "ExplorePlanningHandoffError";
  }
}

const hasAmapVerifiedCoordinate = (place: Place) => Number.isFinite(place.lat)
  && Number.isFinite(place.lng)
  && (/amap/i.test(place.id) || /amap|高德/i.test(place.verificationSource ?? ""));

const questionMessage = (conversationId: string, result: AgentTurnResult): Omit<ConversationMessage, "id" | "createdAt"> => ({
  conversationId,
  role: "assistant",
  kind: result.kind === "clarification" ? "question" : "confirmation",
  content: result.replyMarkdown || (result.kind === "clarification" ? result.question.prompt : "请确认出行条件"),
  attachmentIds: [],
  sourceAudit: [],
  structuredPayload: result,
});

export const startExplorePlanning = (
  { place, cityId }: ExplorePlanningHandoffInput,
  store: ConversationStore = conversationService,
): ExplorePlanningHandoffResult => {
  const destination = place.name.trim();
  if (!destination) throw new ExplorePlanningHandoffError("地点名称不能为空，无法创建规划会话。");

  let conversation: Conversation | undefined;
  try {
    conversation = store.create(cityId, destination);
    const userText = `我想去${destination}`;
    const userMessage = store.addMessage({
      conversationId: conversation.id,
      role: "user",
      kind: "text",
      content: userText,
      attachmentIds: [],
      sourceAudit: [],
    });
    const request: AgentRequest = {
      conversationId: conversation.id,
      messageId: userMessage.id,
      text: userText,
      attachmentIds: [],
      cityId,
      action: { type: "message", text: userText },
    };
    const result = advanceClarification(request);
    const planningState: PlanningState = {
      ...result.planningState,
      destination,
      destinationCandidateId: place.id,
      ...(hasAmapVerifiedCoordinate(place)
        ? { destinationPoint: { lat: place.lat!, lng: place.lng!, label: destination, source: "amap" as const } }
        : {}),
    };
    const enrichedResult: AgentTurnResult = { ...result, planningState };
    store.updatePlanningState(conversation.id, planningState, enrichedResult.kind);
    store.addMessage(questionMessage(conversation.id, enrichedResult));

    // Conversation writes remain locally durable even if a cloud push later
    // fails; existing graph writes already make this best-effort in background.
    void import("./cloudSyncService").then(({ cloudSyncService }) => {
      void cloudSyncService.pushConversationGraph(conversation!.id);
    });
    return { conversationId: conversation.id, planningState };
  } catch (error) {
    if (conversation) store.rollbackConversationGraph(conversation.id);
    throw new ExplorePlanningHandoffError("创建规划会话失败，旧会话未被修改。", error);
  }
};
