import { useNavigate } from "react-router-dom";
import { ArrowRight, Compass, MapPin, Tag } from "lucide-react";
import type { InspirationArticle } from "../../types/inspirationSearch";

type InspirationCardProps = {
  article: InspirationArticle;
};

export default function InspirationCard({ article }: InspirationCardProps) {
  const navigate = useNavigate();

  const handleStartPlan = () => {
    const target = article.placeNames[0] || article.title;
    navigate(`/app?destination=${encodeURIComponent(target)}`);
  };

  return (
    <div className="group relative flex flex-col justify-between p-5 rounded-xl bg-[var(--qn-surface)] border border-[var(--qn-line)] space-y-4 transition-colors hover:border-[var(--qn-line-strong)]">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-[var(--qn-muted)]">
          <div className="flex items-center gap-1.5 font-bold">
            <Compass className="w-3.5 h-3.5 text-[var(--qn-body)]" />
            <span>{article.source}</span>
          </div>
          <span className="text-[11px] text-[var(--qn-muted)]">{article.author}</span>
        </div>

        <h3 className="font-bold text-base text-[var(--qn-ink)]">
          {article.title}
        </h3>

        <p className="text-xs text-[var(--qn-body)] leading-relaxed line-clamp-3">{article.summary}</p>
      </div>

      <div className="space-y-3 pt-2 border-t border-[var(--qn-line)]">
        {/* Places & Tags */}
        <div className="flex flex-wrap gap-1.5">
          {article.placeNames.map((place) => (
            <span
              key={place}
              className="flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[var(--qn-surface-muted)] border border-[var(--qn-line)] text-[11px] font-bold text-[var(--qn-ink)]"
            >
              <MapPin className="w-3 h-3 text-[var(--qn-muted)]" />
              {place}
            </span>
          ))}

          {article.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[var(--qn-surface-muted)] text-[10px] text-[var(--qn-muted)]"
            >
              <Tag className="w-2.5 h-2.5" />
              {tag}
            </span>
          ))}
        </div>

        {/* Action Button */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex min-w-0 flex-col items-start gap-1">
            <span className="max-w-[180px] truncate text-[10px] text-[var(--qn-muted)]">{article.rightsNote}</span>
            {article.sourceUrl && <a href={article.sourceUrl} target="_blank" rel="noreferrer noopener" onClick={(event) => event.stopPropagation()} className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--qn-info)]">查看来源链接</a>}
          </div>

          <button
            onClick={handleStartPlan}
            className="ui-button ui-button-primary"
          >
            <span>以此开启规划</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
