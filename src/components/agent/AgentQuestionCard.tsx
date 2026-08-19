import type { AgentQuestion } from "../../types/agent";
import QuickOptionQuestion from "./QuickOptionQuestion";
import DateRangeQuestion from "./DateRangeQuestion";
import LocationQuestion from "./LocationQuestion";
import PreferenceQuestion from "./PreferenceQuestion";
import type { LocationCandidate } from "../../services/locationCandidateService";

type AgentQuestionCardProps = {
  question: AgentQuestion;
  cityId: string;
  disabled?: boolean;
  onSelect: (value: string | string[]) => void;
  onDateRange: (startDate: string, endDate: string) => void;
  onLocation: (candidate: LocationCandidate) => void;
};

export default function AgentQuestionCard({ question, cityId, disabled = false, onSelect, onDateRange, onLocation }: AgentQuestionCardProps) {
  if (question.type === "date-range") return <DateRangeQuestion question={question} disabled={disabled} onSelect={onDateRange} />;
  if (question.type === "location") return <LocationQuestion question={question} cityId={cityId} disabled={disabled} onSelect={onLocation} />;
  if (question.type === "multi-select") return <PreferenceQuestion question={question} disabled={disabled} onSelect={onSelect} />;
  return <QuickOptionQuestion question={question} disabled={disabled} onSelect={onSelect} />;
}
