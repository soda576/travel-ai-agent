import type { AgentQuestion, AgentTurnAction } from "../../types/agent";
import type { ConversationMessage } from "../../types/conversation";
import type { PlanningField } from "../../types/planningState";
import { isAgentTurnResult } from "../../types/agent";
import AgentQuestionCard from "./AgentQuestionCard";
import PlanningConfirmationCard from "./PlanningConfirmationCard";
import GuideMessageCard from "./GuideMessageCard";
import SafeMarkdown from "./SafeMarkdown";

type AgentTurnMessageProps = {
  message: ConversationMessage;
  cityId: string;
  conversationId: string;
  disabled?: boolean;
  onAction: (action: AgentTurnAction, displayText: string) => void;
  onSaved?: () => void;
};

export const shouldRenderClarificationText = (content: string, prompt: string): boolean => {
  const normalizedContent = content.trim();
  return normalizedContent.length > 0 && normalizedContent !== prompt.trim();
};

export const formatAgentActionValue = (question: Pick<AgentQuestion, "options">, value: string | string[]): string => {
  const values = Array.isArray(value) ? value : [value];
  return values.map((item) => question.options?.find((option) => option.value === item)?.label ?? item).join("、");
};

export default function AgentTurnMessage({ message, cityId, conversationId, disabled = false, onAction, onSaved }: AgentTurnMessageProps) {
  const result = message.structuredPayload;
  if (!result || !isAgentTurnResult(result)) {
    return <GuideMessageCard content={message.content} planSession={message.planSessionSnapshot} conversationId={conversationId} onSaved={onSaved} />;
  }

  if (result.kind === "clarification") {
    return (
      <div className="space-y-4">
        {shouldRenderClarificationText(message.content, result.question.prompt) && <SafeMarkdown content={message.content} />}
        <AgentQuestionCard
          question={result.question}
          cityId={cityId}
          disabled={disabled}
          onSelect={(value) => onAction({ type: "select", field: result.question.field, value }, formatAgentActionValue(result.question, value))}
          onDateRange={(startDate, endDate) => onAction({ type: "date-range", startDate, endDate }, `${startDate} 至 ${endDate}`)}
          onLocation={(candidate) => onAction({ type: "location", candidateId: candidate.candidateId, label: candidate.label, point: candidate.point }, candidate.label)}
        />
      </div>
    );
  }

  if (result.kind === "confirmation") {
    return (
      <div className="space-y-4">
        <SafeMarkdown content={message.content || "请确认出行条件"} />
        <PlanningConfirmationCard
          planningState={result.planningState}
          disabled={disabled}
          onConfirm={() => onAction({ type: "confirm" }, "确认并生成攻略")}
          onEdit={(field) => onAction({ type: "edit", field: field as PlanningField }, `修改${field}`)}
        />
      </div>
    );
  }

  return (
    <GuideMessageCard
      content={message.content || result.replyMarkdown}
      planSession={result.planSession}
      conversationId={conversationId}
      detailedGuide={result.detailedGuide}
      evidence={result.evidence}
      onSaved={onSaved}
    />
  );
}
