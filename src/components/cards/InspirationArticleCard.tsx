import { ExternalLink, Image as ImageIcon } from "lucide-react";
import type { InspirationArticle } from "../../types/inspirationSearch";

export default function InspirationArticleCard({ article }: { article: InspirationArticle }) {
  return (
    <article className="overflow-hidden rounded-xl bg-[var(--qn-surface)] border border-[var(--qn-line)]">
      {article.imageUrl ? (
        <img src={article.imageUrl} alt={article.title} className="h-44 w-full object-cover" />
      ) : (
        <div className="relative h-44 bg-[var(--qn-surface-muted)] border-b border-[var(--qn-line)]">
          <div className="absolute left-4 top-4 rounded-lg bg-[var(--qn-surface)] px-3 py-1 text-xs font-bold text-[var(--qn-body)] border border-[var(--qn-line)]">
            {article.source}灵感
          </div>
          <div className="absolute bottom-4 right-4 grid h-11 w-11 place-items-center rounded-lg bg-[var(--qn-surface)] text-[var(--qn-body)] border border-[var(--qn-line)]">
            <ImageIcon size={20} />
          </div>
        </div>
      )}
      <div className="space-y-3 p-4">
        <div>
          <p className="text-xs font-bold text-[var(--qn-info)]">{article.author ?? article.source}</p>
          <h3 className="mt-1 line-clamp-2 text-lg font-bold text-[var(--qn-ink)]">{article.title}</h3>
        </div>
        <p className="line-clamp-3 text-sm leading-6 text-[var(--qn-body)]">{article.summary}</p>
        <div className="flex flex-wrap gap-2">
          {article.tags.slice(0, 4).map((tag) => (
            <span key={tag} className="chip">{tag}</span>
          ))}
        </div>
        <p className="rounded-lg bg-[var(--qn-surface-muted)] px-3 py-2 text-xs leading-5 text-[var(--qn-body)]">{article.rightsNote}</p>
        {article.sourceUrl && (
          <a href={article.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-bold text-[var(--qn-info)]">
            查看来源 <ExternalLink size={14} />
          </a>
        )}
      </div>
    </article>
  );
}
