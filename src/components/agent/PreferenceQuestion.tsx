import type { AgentQuestion } from "../../types/agent";
import QuickOptionQuestion from "./QuickOptionQuestion";

type PreferenceQuestionProps = {
  question: AgentQuestion;
  disabled?: boolean;
  onSelect: (value: string | string[]) => void;
};

export default function PreferenceQuestion({ question, disabled = false, onSelect }: PreferenceQuestionProps) {
  if (question.type !== "multi-select") return <QuickOptionQuestion question={question} disabled={disabled} onSelect={onSelect} />;
  return (
    <div className="space-y-3" data-testid={`agent-question-${question.field}`}>
      <p className="qn-question-prompt">{question.prompt}</p>
      <div className="flex flex-wrap gap-2">
        {(question.options ?? []).map((option) => (
          <button key={option.value} type="button" disabled={disabled} onClick={() => onSelect(option.value)} data-testid={`agent-option-${option.value}`} className="qn-option-button">{option.label}</button>
        ))}
      </div>
      <button type="button" disabled={disabled} onClick={() => onSelect([])} className="text-xs font-bold text-[var(--qn-muted)] underline underline-offset-2">不限偏好，继续</button>
    </div>
  );
}
