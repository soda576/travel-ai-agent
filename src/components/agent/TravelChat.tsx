import { useEffect, useRef } from "react";
import { Bot, Sparkles, User } from "lucide-react";
import type { Conversation, ConversationMessage } from "../../types/conversation";
import type { AgentRunEvent, AgentTurnAction } from "../../types/agent";
import { advanceClarification } from "../../services/agentRuntimeService";
import { agentRunCoordinator } from "../../services/agentRunCoordinator";
import { conversationService } from "../../services/conversationService";
import AgentRunTrace from "./AgentRunTrace";
import ChatComposer from "./ChatComposer";
import AgentTurnMessage from "./AgentTurnMessage";
import { useAgentRun } from "../../hooks/useAgentRun";

type TravelChatProps = {
  conversation: Conversation;
  messages: ConversationMessage[];
  onMessageAdded: () => void;
  initialQuery?: string;
};

export const mergeAgentEvent = (events: AgentRunEvent[], event: AgentRunEvent): AgentRunEvent[] => [
  ...events.filter((existing) => existing.stage !== event.stage),
  event,
].sort((left, right) => left.sequence - right.sequence);

const isActiveRun = (phase?: string) => phase === "queued" || phase === "running";

const isDefaultTitle = (title: string) => title.startsWith("新建") || title.startsWith("计划");

const updateConversationTitle = (conversation: Conversation, destination?: string) => {
  const title = destination?.trim();
  if (!title || !isDefaultTitle(conversation.title) || /^(?:继续|接着|返回|恢复)(?:\s|$)/.test(title)) return;
  conversationService.rename(conversation.id, title.slice(0, 30));
};

export default function TravelChat({
  conversation,
  messages,
  onMessageAdded,
  initialQuery,
}: TravelChatProps) {
  const runSnapshot = useAgentRun(conversation.id);
  const isRunning = isActiveRun(runSnapshot?.phase);
  const scrollRef = useRef<HTMLDivElement>(null);
  const initialQueryRef = useRef<string | undefined>(undefined);
  const notifiedResultRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, runSnapshot?.events]);

  useEffect(() => {
    if (!runSnapshot?.resultMessageId || notifiedResultRef.current === runSnapshot.resultMessageId) return;
    notifiedResultRef.current = runSnapshot.resultMessageId;
    if (!messages.some((message) => message.id === runSnapshot.resultMessageId)) onMessageAdded();
  }, [messages, onMessageAdded, runSnapshot?.resultMessageId]);

  const handleTurn = (text: string, attachmentIds: string[], action: AgentTurnAction) => {
    if (isRunning) return;

    // A second confirm while the same run is active must not create another user
    // message or another remote generation task.
    if (action.type === "confirm" && isActiveRun(runSnapshot?.phase)) return;

    const userMsg = conversationService.addMessage({
      conversationId: conversation.id,
      role: "user",
      kind: "text",
      content: text,
      attachmentIds,
      sourceAudit: [],
    });
    onMessageAdded();

    const latestConversation = conversationService.get(conversation.id) || conversation;
    const request = {
      conversationId: conversation.id,
      messageId: userMsg.id,
      text,
      attachmentIds,
      cityId: latestConversation.cityId,
      action,
      planningState: latestConversation.planningState,
    };

    if (action.type === "confirm") {
      agentRunCoordinator.start(request);
      return;
    }

    // Structured clarification is a synchronous local reducer. No research,
    // writer, route, or weather task is started until the user confirms.
    const result = advanceClarification(request);
    conversationService.updatePlanningState(conversation.id, result.planningState, result.kind);
    updateConversationTitle(conversation, result.planningState.destination);

    const isGuide = result.kind === "guide";
    conversationService.addMessage({
      conversationId: conversation.id,
      role: "assistant",
      kind: isGuide ? "guide" : result.kind === "clarification" ? "question" : "confirmation",
      content: result.replyMarkdown || (result.kind === "clarification" ? result.question.prompt : "请确认出行条件"),
      attachmentIds: [],
      sourceAudit: isGuide ? result.sourceAudit : [],
      planSessionId: isGuide ? result.planSession.id : undefined,
      planSessionSnapshot: isGuide ? result.planSession : undefined,
      structuredPayload: result,
    });
    if (isGuide) conversationService.setLatestPlanSession(conversation.id, result.planSession.id);
    onMessageAdded();
  };

  const handleSend = async (text: string, attachmentIds: string[]) => {
    handleTurn(text, attachmentIds, { type: "message", text });
  };

  const handleStructuredAction = async (action: AgentTurnAction, displayText: string) => {
    handleTurn(displayText, [], action);
  };

  const handleStop = () => {
    agentRunCoordinator.cancel(conversation.id);
  };

  // Handle initialQuery auto-trigger if prompt was passed from landing page query param.
  useEffect(() => {
    if (!initialQuery || initialQueryRef.current === initialQuery || messages.length > 0 || isRunning) return;
    initialQueryRef.current = initialQuery;
    handleSend(initialQuery, []);
  }, [initialQuery]);

  const showRunTrace = Boolean(runSnapshot && runSnapshot.events.length > 0 && (
    runSnapshot.phase === "queued" || runSnapshot.phase === "running" || runSnapshot.phase === "succeeded" || runSnapshot.phase === "failed" || runSnapshot.phase === "interrupted"
  ));

  return (
    <div className="qn-chat-workspace">
      {/* Conversation header */}
      <div className="px-5 py-3 border-b border-[var(--qn-line)] flex items-center justify-between bg-[var(--qn-surface)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[var(--qn-surface-muted)] text-[var(--qn-body)] flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-bold text-sm text-[var(--qn-ink)] truncate">{conversation.title}</h2>
            <p className="text-[10px] text-[var(--qn-muted)]">去哪玩 Travel Agent · 实时来源核验</p>
          </div>
        </div>
      </div>

      <div className="qn-chat-messages">
        {messages.length === 0 && !isRunning && (
          <div className="py-12 text-center space-y-3 max-w-md mx-auto">
            <div className="w-11 h-11 rounded-lg bg-[var(--qn-surface-muted)] text-[var(--qn-body)] flex items-center justify-center mx-auto">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base text-[var(--qn-ink)]">今天想去哪里玩？</h3>
            <p className="text-xs text-[var(--qn-muted)] leading-relaxed">
              输入城市、主题、预算或交通偏好，Agent 将为你生成定制时间轴、推荐打卡点与交通避坑指南。
            </p>
          </div>
        )}

        {messages.map((msg) => {
          const isUser = msg.role === "user";

          return (
            <div key={msg.id} className={`flex items-start gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${isUser ? "bg-[var(--qn-ink)] text-[var(--qn-canvas)]" : "bg-[var(--qn-surface-muted)] text-[var(--qn-body)]"}`}>
                {isUser ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
              </div>

              <div className={`max-w-[85%] sm:max-w-[78%] min-w-0 ${isUser ? "qn-user-message" : "qn-agent-message"}`}>
                {isUser ? (
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                ) : (
                  <AgentTurnMessage
                    message={msg}
                    cityId={conversation.cityId}
                    conversationId={conversation.id}
                    disabled={isRunning || runSnapshot?.phase === "succeeded"}
                    onAction={(action, displayText) => void handleStructuredAction(action, displayText)}
                    onSaved={() => onMessageAdded()}
                  />
                )}
              </div>
            </div>
          );
        })}

        {showRunTrace && <AgentRunTrace events={runSnapshot?.events ?? []} phase={runSnapshot?.phase} error={runSnapshot?.error} />}

        <div ref={scrollRef} />
      </div>

      <div className="qn-chat-composer-wrap">
        <ChatComposer onSend={handleSend} onStop={handleStop} isRunning={isRunning} conversationId={conversation.id} />
      </div>
    </div>
  );
}
