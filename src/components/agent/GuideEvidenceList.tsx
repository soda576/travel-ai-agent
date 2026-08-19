import type { EvidenceItem } from "../../types/agent";

type GuideEvidenceListProps = { evidence: EvidenceItem[] };

export default function GuideEvidenceList({ evidence }: GuideEvidenceListProps) {
  if (evidence.length === 0) return <p className="text-xs text-[var(--qn-muted)]">暂无可展示的外部检索证据；规则降级内容没有把搜索摘要当作事实。</p>;
  return (
    <div className="space-y-2">
      {evidence.map((item) => (
        <div key={item.id} className="rounded-lg border border-[var(--qn-line)] bg-[var(--qn-surface)] p-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {item.sourceUrl ? (
              <a href={item.sourceUrl} target="_blank" rel="noreferrer noopener" className="font-bold text-[var(--qn-info)] underline underline-offset-2">{item.title}</a>
            ) : <span className="font-bold text-[var(--qn-ink)]">{item.title}</span>}
            <span className="ui-badge">{item.provider}</span>
          </div>
          <p className="mt-1 leading-5 text-[var(--qn-body)]">{item.summary}</p>
        </div>
      ))}
    </div>
  );
}
