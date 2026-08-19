import { ArrowRight, CheckCircle2, ExternalLink, MapPin, Navigation } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import type { Place } from "../../types/place";

type ExploreResultsPanelProps = {
  places: Place[];
  selectedPlace?: Place;
  visitedIds: Set<string>;
  onSelectPlace: (place: Place) => void;
  onStartPlan: (place: Place) => void;
  isStartingPlan?: boolean;
};

const sourceLabel = (place: Place) => place.id.startsWith("amap-")
  ? "高德 POI 候选"
  : place.id.startsWith("osm-") ? "OpenStreetMap 开放候选" : "精选地点";

export default function ExploreResultsPanel({ places, selectedPlace, visitedIds, onSelectPlace, onStartPlan, isStartingPlan = false }: ExploreResultsPanelProps) {
  const selectedResultRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    selectedResultRef.current?.scrollIntoView({ block: "nearest" });
  }, [selectedPlace?.id]);

  return (
    <aside className="flex h-[min(62vh,560px)] min-h-[360px] min-w-0 flex-col overflow-hidden rounded-xl border border-[var(--qn-line)] bg-[var(--qn-surface)] p-4" data-testid="explore-results-panel">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-[var(--qn-ink)]">地点结果</h2>
          <p className="mt-1 text-[11px] text-[var(--qn-muted)]">显示来源、核验状态和真实坐标；开放候选会明确标注待核验。</p>
        </div>
        <span className="ui-badge">{places.length}</span>
      </div>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1" data-testid="explore-results-scroll">
        {places.length === 0 ? (
          <div className="grid min-h-40 place-items-center rounded-lg bg-[var(--qn-surface-muted)] p-5 text-center text-xs text-[var(--qn-muted)]">没有找到可核验地点，换一个具体名称试试。</div>
        ) : places.map((place) => {
          const selected = selectedPlace?.id === place.id;
          const visited = visitedIds.has(place.id);
          return (
            <button
              key={place.id}
              ref={selected ? selectedResultRef : undefined}
              type="button"
              data-testid={`explore-result-${place.id}`}
              aria-selected={selected}
              onClick={() => onSelectPlace(place)}
              className={`qn-history-item w-full ${selected ? "qn-history-item-active" : ""}`}
            >
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-sm text-[var(--qn-ink)]">{place.name}</span>
                  {visited && <span className="ui-badge ui-badge-info"><CheckCircle2 size={11} />已去</span>}
                </span>
                <span className="mt-0.5 block text-[11px] text-[var(--qn-muted)]">{place.district} · {sourceLabel(place)}</span>
                <span className="mt-1.5 block line-clamp-2 text-xs leading-5 text-[var(--qn-body)]">{place.recommendation || place.description}</span>
                <span className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-[var(--qn-muted)]">
                  {Number.isFinite(place.lat) && Number.isFinite(place.lng) ? <span>坐标可用</span> : <span>暂无坐标</span>}
                  {place.curationStatus !== "curated" && <span>待核验</span>}
                </span>
              </span>
              <MapPin size={16} className={place.curationStatus === "curated" ? "text-[var(--qn-focus)] shrink-0" : "text-[var(--qn-muted)] shrink-0"} />
            </button>
          );
        })}
      </div>

      {selectedPlace && (
        <div className="mt-3 space-y-2 border-t border-[var(--qn-line)] pt-3">
          <p className="text-xs font-bold text-[var(--qn-ink)]">已选：{selectedPlace.name}</p>
          <div className="flex flex-wrap gap-2">
            <Link to={`/places/${selectedPlace.id}`} className="ui-button ui-button-secondary"><ArrowRight size={13} />查看详情</Link>
            <button type="button" disabled={isStartingPlan} onClick={() => onStartPlan(selectedPlace)} className="ui-button ui-button-primary"><Navigation size={13} />{isStartingPlan ? "正在创建规划" : "以此规划"}</button>
          </div>
        </div>
      )}

      {selectedPlace?.id.startsWith("osm-") && <p className="mt-3 text-[10px] text-[var(--qn-muted)]">OpenStreetMap 开放地理数据 © OpenStreetMap contributors · Open Database License</p>}
      {selectedPlace?.id.startsWith("amap-") && <a href="https://ditu.amap.com/" target="_blank" rel="noreferrer noopener" className="mt-3 inline-flex items-center gap-1 text-[10px] text-[var(--qn-info)]">查看高德来源 <ExternalLink size={11} /></a>}
    </aside>
  );
}
