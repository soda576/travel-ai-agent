import type { AgentOption, AgentQuestion } from "../../types/agent";

type QuickOptionQuestionProps = {
  question: AgentQuestion;
  disabled?: boolean;
  onSelect: (value: string) => void;
};

export default function QuickOptionQuestion({ question, disabled = false, onSelect }: QuickOptionQuestionProps) {
  return (
    <div className="space-y-3" data-testid={`agent-question-${question.field}`}>
      <p className="qn-question-prompt">{question.prompt}</p>
      <div className="qn-option-grid">
        {(question.options ?? []).map((option: AgentOption) => (
          <button
            key={option.value}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(option.value)}
            aria-label={option.label}
            data-testid={`agent-option-${option.value}`}
            className="qn-option-button"
          >
            <span>{option.label}</span>
            {option.description && <span className="mt-0.5 block text-xs font-normal text-[var(--qn-muted)]">{option.description}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
