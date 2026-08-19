import { useState } from "react";
import type { AgentQuestion } from "../../types/agent";
import { searchLocationCandidates, type LocationCandidate } from "../../services/locationCandidateService";

type LocationQuestionProps = {
  question: AgentQuestion;
  cityId: string;
  disabled?: boolean;
  onSelect: (candidate: LocationCandidate) => void;
};

export default function LocationQuestion({ question, cityId, disabled = false, onSelect }: LocationQuestionProps) {
  const [query, setQuery] = useState("");
  const [candidates, setCandidates] = useState<LocationCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const search = async (value = query) => {
    if (value.trim().length < 2 || disabled) return;
    setLoading(true);
    setError("");
    try {
      const result = await searchLocationCandidates(value, cityId);
      setCandidates(result);
      if (result.length === 0) setError("暂时没有可核验的高德候选，请换一个地铁站、小区、商圈或车站名称。未选中候选前不会用于真实路线。");
    } catch {
      setError("出发地搜索服务暂时不可用，未把自由文本当作真实坐标。");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3" data-testid="agent-question-origin">
      <p className="qn-question-prompt">{question.prompt}</p>
      <div className="space-y-2" aria-label="出发地搜索入口">
        <p className="qn-question-hint">支持搜索任意小区、地铁站、商圈、学校、车站或地址。输入内容会先请求高德 POI，找不到 POI 时再用高德地理编码，不受固定候选限制。</p>
      </div>
      <div className="flex gap-2">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && void search()}
          placeholder="输入小区、地铁站、商圈、学校或车站"
          disabled={disabled}
          aria-label="出发地搜索输入"
          className="ui-input min-w-0 flex-1"
        />
        <button
          type="button"
          onClick={() => void search()}
          disabled={disabled || loading || query.trim().length < 2}
          className="ui-button ui-button-primary"
        >
          {loading ? "搜索中" : "搜索"}
        </button>
      </div>
      {error && <p className="rounded-lg border border-[color-mix(in_srgb,var(--qn-warning)_45%,transparent)] bg-[color-mix(in_srgb,var(--qn-warning)_8%,var(--qn-surface))] px-3 py-2 text-xs leading-5 text-[var(--qn-warning)]">{error}</p>}
      <div className="space-y-2">
        {candidates.map((candidate) => (
          <button
            key={candidate.candidateId}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(candidate)}
            className="qn-confirm-row"
            aria-label={`选择出发地 ${candidate.label}`}
          >
            <span className="min-w-0">
              <span className="block text-sm font-bold text-[var(--qn-ink)]">{candidate.label}</span>
              <span className="mt-0.5 block text-xs text-[var(--qn-muted)]">{candidate.address} · 高德候选 · {candidate.confidence === "high" ? "高置信度" : "待复核"}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
