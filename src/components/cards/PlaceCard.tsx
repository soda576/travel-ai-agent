import { Link } from "react-router-dom";
import { Clock, Heart, MapPin, ShieldCheck, Sparkles, WalletCards } from "lucide-react";
import type { Place } from "../../types/place";
import { dataGovernanceService } from "../../services/dataGovernanceService";

type PlaceCardProps = {
  place: Place;
  wishlisted?: boolean;
  visited?: boolean;
  onWishlist?: (place: Place) => void;
  onVisited?: (place: Place) => void;
};

export default function PlaceCard({ place, wishlisted, visited, onWishlist, onVisited }: PlaceCardProps) {
  return (
    <article className="ui-panel overflow-hidden">
      <div className="relative h-32 bg-[var(--qn-surface-muted)] border-b border-[var(--qn-line)]">
        <div className="absolute left-4 top-4 rounded-lg bg-[var(--qn-surface)] px-3 py-1.5 text-sm font-bold text-[var(--qn-ink)] border border-[var(--qn-line)]">
          {place.district}
        </div>
        <div className="absolute bottom-4 right-4 rounded-lg bg-[var(--qn-surface)] px-3 py-1.5 text-sm font-bold text-[var(--qn-body)] border border-[var(--qn-line)]">
          {place.categories[0]}
        </div>
      </div>
      <div className="space-y-4 p-4">
        <div>
          <Link to={`/places/${place.id}`} className="text-lg font-bold text-[var(--qn-ink)] hover:text-[var(--qn-body)]">
            {place.name}
          </Link>
          <p className="mt-1 line-clamp-2 text-sm leading-6 text-[var(--qn-body)]">{place.description}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {place.tags.slice(0, 4).map((tag) => (
            <span className="chip" key={tag}>
              {tag}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2 text-xs text-[var(--qn-muted)]">
          <span className="flex items-center gap-1">
            <Clock size={14} />
            {place.estimatedDurationHours}h
          </span>
          <span className="flex items-center gap-1">
            <WalletCards size={14} />
            {place.estimatedCostText}
          </span>
          <span className="flex items-center gap-1">
            <MapPin size={14} />
            {place.indoorOutdoor === "indoor" ? "室内" : place.indoorOutdoor === "outdoor" ? "户外" : "室内外"}
          </span>
        </div>
        <p className="source-note flex items-start gap-2 pt-3 text-[11px] text-[var(--qn-muted)]">
          <ShieldCheck className={`mt-0.5 shrink-0 ${place.curationStatus === "curated" ? "text-[var(--qn-success)]" : "text-[var(--qn-info)]"}`} size={15} />
          <span>
            {dataGovernanceService.getAuditBadge(place).badgeText} · {place.lastVerifiedAt ? `${place.lastVerifiedAt} 复核` : "信息准时性以现场公示为准"}
          </span>
        </p>
        <div className="flex gap-2">
          <button onClick={() => onWishlist?.(place)} className={`ui-button flex-1 text-sm ${wishlisted ? "ui-button-destructive" : "ui-button-ghost"}`}>
            <Heart className="mr-1 inline" size={16} />
            {wishlisted ? "已想去" : "想去"}
          </button>
          <button onClick={() => onVisited?.(place)} className="ui-button ui-button-secondary flex-1 text-sm">
            <Sparkles className="mr-1 inline" size={16} />
            {visited ? "已去过" : "标记去过"}
          </button>
        </div>
      </div>
    </article>
  );
}
