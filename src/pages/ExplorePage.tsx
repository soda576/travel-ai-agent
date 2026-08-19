import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Compass, Footprints, Map, Search } from "lucide-react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import type { AppContextValue } from "../appContext";
import type { Place } from "../types/place";
import InspirationFeed from "../components/explore/InspirationFeed";
import ExploreMapPanel from "../components/explore/ExploreMapPanel";
import ExploreResultsPanel from "../components/explore/ExploreResultsPanel";
import FootprintPage from "./FootprintPage";
import { placeService } from "../services/placeService";
import { poiSearchService } from "../services/poiSearchService";
import { listFeaturedPlaces } from "../services/featuredPlaceService";
import { ExplorePlanningHandoffError, startExplorePlanning } from "../services/explorePlanningHandoffService";

type ExploreTab = "map" | "inspiration" | "footprint";
type MobileExploreView = "map" | "results";

const mergePlaces = (places: Place[]) => {
  const seen = new Set<string>();
  return places.filter((place) => {
    const key = place.name.replace(/\s+/g, "").toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

export default function ExplorePage() {
  const context = useOutletContext<AppContextValue>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const city = context.city;
  const requestedTab = searchParams.get("tab");
  const activeTab: ExploreTab = requestedTab === "inspiration" || requestedTab === "footprint" ? requestedTab : "map";
  const [mobileView, setMobileView] = useState<MobileExploreView>("map");
  const [query, setQuery] = useState(city.name);
  const [places, setPlaces] = useState<Place[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<Place>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isCreatingPlan, setIsCreatingPlan] = useState(false);
  const creatingPlanRef = useRef(false);

  const searchPlaces = useCallback(async (value: string) => {
    const clean = value.trim();
    const cityPrefix = city.name.replace(/\s+/g, "");
    const isFeaturedQuery = !clean || clean.replace(/\s+/g, "") === cityPrefix;
    setLoading(true);
    setError("");
    try {
      if (isFeaturedQuery) {
        const featured = listFeaturedPlaces(city.id);
        setPlaces(featured);
        setSelectedPlace(featured[0]);
        return;
      }
      const searchQuery = clean.replace(cityPrefix, "").trim() || clean;
      const result = await poiSearchService.search(searchQuery, city.id);
      const merged = mergePlaces([
        ...result.curated.filter((place) => place.curationStatus === "curated"),
        ...result.poiCandidates.filter((place) => place.curationStatus !== "curated"),
      ]).slice(0, 50);
      const nextPlaces = merged;
      setPlaces(nextPlaces);
      setSelectedPlace(nextPlaces[0]);
    } catch {
      const localPlaces = (isFeaturedQuery ? listFeaturedPlaces(city.id) : placeService.searchPlaces(clean, city.id).filter((place) => place.curationStatus === "curated")).slice(0, 20);
      setPlaces(localPlaces);
      setSelectedPlace(localPlaces[0]);
      setError("地图搜索服务暂时不可用，已保留本地可核验地点列表。");
    } finally {
      setLoading(false);
    }
  }, [city.id, city.name]);

  useEffect(() => {
    setQuery(city.name);
    void searchPlaces(city.name);
  }, [city.name, searchPlaces]);

  const visitedIds = useMemo(() => new Set(context.visits.map((visit) => visit.placeId)), [context.visits]);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    void searchPlaces(query);
  };

  const setActiveTab = (tab: ExploreTab) => {
    setSearchParams(tab === "map" ? {} : { tab });
  };

  const startPlan = (place: Place) => {
    if (creatingPlanRef.current) return;
    creatingPlanRef.current = true;
    setIsCreatingPlan(true);
    setError("");
    try {
      const result = startExplorePlanning({ place, cityId: city.id });
      navigate(`/app?conversation=${encodeURIComponent(result.conversationId)}`);
      // The navigation unmounts this page. Keep the short synchronous critical
      // section locked so a double click cannot create a second conversation.
    } catch (handoffError) {
      creatingPlanRef.current = false;
      setIsCreatingPlan(false);
      setError(handoffError instanceof ExplorePlanningHandoffError ? handoffError.message : "创建规划会话失败，请重试。");
    }
  };

  return (
    <div className="space-y-6 pb-12" data-testid="explore-page">
      <div className="explore-header flex flex-col gap-4 rounded-xl border border-[var(--qn-line)] bg-[var(--qn-surface)] p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-lg font-bold text-[var(--qn-ink)]">城市探索工作台 · 灵感与足迹</h1>
          <p className="mt-1 text-xs text-[var(--qn-muted)]">先定位真实地点，再查看来源、复核状态、攻略灵感和个人足迹。</p>
        </div>
        <div className="ui-segmented overflow-x-auto" role="group" aria-label="探索视图">
          <button type="button" onClick={() => setActiveTab("map")} aria-pressed={activeTab === "map"} className={activeTab === "map" ? "active" : ""}><Map size={14} />地图探索</button>
          <button type="button" onClick={() => setActiveTab("inspiration")} aria-pressed={activeTab === "inspiration"} className={activeTab === "inspiration" ? "active" : ""}><Compass size={14} />攻略灵感</button>
          <button type="button" onClick={() => setActiveTab("footprint")} aria-pressed={activeTab === "footprint"} className={activeTab === "footprint" ? "active" : ""}><Footprints size={14} />我的足迹</button>
        </div>
      </div>

      {activeTab === "map" && (
        <div className="space-y-4" data-testid="explore-map-workbench">
          <form onSubmit={submitSearch} className="relative">
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--qn-muted)]" />
            <input
              data-testid="explore-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`${city.name} 景点、商圈或公园`}
              aria-label="探索搜索"
              className="ui-input w-full pl-12 pr-24"
            />
            <button type="submit" disabled={loading} className="ui-button ui-button-primary absolute right-2 top-1/2 -translate-y-1/2" style={{ minHeight: 36 }}>
              {loading ? "搜索中" : "搜索"}
            </button>
          </form>
          {error && <p role="alert" className="rounded-lg border border-[color-mix(in_srgb,var(--qn-warning)_45%,transparent)] bg-[color-mix(in_srgb,var(--qn-warning)_8%,var(--qn-surface))] px-3 py-2 text-xs text-[var(--qn-warning)]">{error}</p>}
          <div className="flex items-center gap-2 lg:hidden">
            <button type="button" onClick={() => setMobileView("map")} aria-pressed={mobileView === "map"} className={`ui-button ${mobileView === "map" ? "ui-button-primary" : "ui-button-secondary"}`}>地图</button>
            <button type="button" onClick={() => setMobileView("results")} aria-pressed={mobileView === "results"} className={`ui-button ${mobileView === "results" ? "ui-button-primary" : "ui-button-secondary"}`}>结果 ({places.length})</button>
          </div>
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
            <div className={`${mobileView === "map" ? "block" : "hidden lg:block"} lg:sticky lg:top-24`} data-testid="explore-map-sticky">
              <ExploreMapPanel city={city} places={places} visits={context.visits} selectedPlace={selectedPlace} onSelectPlace={setSelectedPlace} />
            </div>
            <div className={`${mobileView === "results" ? "block" : "hidden lg:block"} min-w-0`}>
              <ExploreResultsPanel places={places} selectedPlace={selectedPlace} visitedIds={visitedIds} onSelectPlace={setSelectedPlace} onStartPlan={startPlan} isStartingPlan={isCreatingPlan} />
            </div>
          </div>
        </div>
      )}

      {activeTab === "inspiration" && <InspirationFeed cityId={city.id} />}
      {activeTab === "footprint" && <FootprintPage />}
    </div>
  );
}
