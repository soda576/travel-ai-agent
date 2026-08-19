import { useCallback, useMemo, useRef, useState } from "react";
import { Map } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { Place } from "../../types/place";
import { cities } from "../../data/cities";
import ExploreMapPanel from "./ExploreMapPanel";
import ExploreResultsPanel from "./ExploreResultsPanel";
import { ExplorePlanningHandoffError, startExplorePlanning } from "../../services/explorePlanningHandoffService";

type ExploreMapWorkbenchProps = {
  places: Place[];
  onSelectPlace?: (place: Place) => void;
};

export default function ExploreMapWorkbench({ places, onSelectPlace }: ExploreMapWorkbenchProps) {
  const navigate = useNavigate();
  const city = cities.find((item) => item.id === places[0]?.cityId) || cities[0];
  const [selectedPlace, setSelectedPlace] = useState<Place | undefined>(places[0]);
  const selectedIds = useMemo(() => new Set<string>(), []);
  const [isCreatingPlan, setIsCreatingPlan] = useState(false);
  const [handoffError, setHandoffError] = useState("");
  const creatingPlanRef = useRef(false);

  const selectPlace = useCallback((place: Place) => {
    setSelectedPlace(place);
    onSelectPlace?.(place);
  }, [onSelectPlace]);

  const startPlan = (place: Place) => {
    if (creatingPlanRef.current) return;
    creatingPlanRef.current = true;
    setIsCreatingPlan(true);
    setHandoffError("");
    try {
      const result = startExplorePlanning({ place, cityId: city.id });
      navigate(`/app?conversation=${encodeURIComponent(result.conversationId)}`);
    } catch (error) {
      creatingPlanRef.current = false;
      setIsCreatingPlan(false);
      setHandoffError(error instanceof ExplorePlanningHandoffError ? error.message : "创建规划会话失败，请重试。");
    }
  };

  return (
    <section className="space-y-4 rounded-xl border border-[var(--qn-line)] bg-[var(--qn-surface)] p-5" data-testid="explore-map-workbench-legacy">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2"><Map className="h-5 w-5 text-[var(--qn-body)]" /><h2 className="font-bold text-base text-[var(--qn-ink)]">地图探索</h2></div>
        <span className="inline-flex items-center gap-1 text-xs text-[var(--qn-muted)]"><Map size={14} />{places.length} 个地点</span>
      </div>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="lg:sticky lg:top-24" data-testid="explore-map-sticky">
          <ExploreMapPanel city={city} places={places} visits={[]} selectedPlace={selectedPlace} onSelectPlace={selectPlace} />
        </div>
        <div className="min-w-0">
          <ExploreResultsPanel places={places} selectedPlace={selectedPlace} visitedIds={selectedIds} onSelectPlace={selectPlace} onStartPlan={startPlan} isStartingPlan={isCreatingPlan} />
        </div>
      </div>
      {handoffError && <p role="alert" className="rounded-lg border border-[color-mix(in_srgb,var(--qn-warning)_45%,transparent)] bg-[color-mix(in_srgb,var(--qn-warning)_8%,var(--qn-surface))] px-3 py-2 text-xs text-[var(--qn-warning)]">{handoffError}</p>}
      <p className="text-[10px] text-[var(--qn-muted)]">地点来源会标注精选或 OpenStreetMap 开放候选；开放候选会明确标注为待核验。</p>
    </section>
  );
}
