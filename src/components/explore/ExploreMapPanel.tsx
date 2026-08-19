import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Map, MapPin, Settings } from "lucide-react";
import { Link } from "react-router-dom";
import type { Place } from "../../types/place";
import type { SupportedCity } from "../../types/city";
import type { UserVisitRecord } from "../../types/user";
import {
  isAmapBrowserConfigured,
  loadAmapBrowserApi,
  type AMapApi,
  type AMapInstance,
  type AMapMarker,
} from "../../services/amapBrowserService";
import { buildExploreMarkerModels, type ExploreMarkerModel } from "../../services/exploreMarkerService";

type ExploreMapPanelProps = {
  city: SupportedCity;
  places: Place[];
  visits: UserVisitRecord[];
  selectedPlace?: Place;
  onSelectPlace: (place: Place) => void;
};

type MarkerEntry = {
  marker: AMapMarker;
  model: ExploreMarkerModel;
  host: HTMLDivElement;
  root: Root;
};

const readQnColor = (name: string, fallback: string) => {
  if (typeof document === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
};

const createPinContent = (entry: MarkerEntry, selected: boolean) => {
  const focusColor = readQnColor("--qn-focus", "#9cb8f4");
  const inkColor = readQnColor("--qn-ink", "#171717");
  const canvasColor = readQnColor("--qn-canvas", "#f7f7f5");
  entry.root.render(
    <span className="block" aria-hidden="true">
      <MapPin
        size={selected ? 34 : 24}
        strokeWidth={selected ? 2.8 : 2.3}
        fill={selected ? focusColor : entry.model.visited ? inkColor : canvasColor}
        color={selected || entry.model.visited ? canvasColor : focusColor}
        className="drop-shadow-md"
      />
    </span>,
  );
  entry.marker.setContent?.(entry.host);
  entry.marker.setLabel?.(selected ? {
    content: entry.model.place.name,
    direction: "top",
    offset: [0, -6],
  } : null);
  entry.marker.setzIndex?.(selected ? 120 : 20);
};

export default function ExploreMapPanel({ city, places, visits, selectedPlace, onSelectPlace }: ExploreMapPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<AMapInstance | undefined>(undefined);
  const amapRef = useRef<AMapApi | undefined>(undefined);
  const markerEntriesRef = useRef(new globalThis.Map<string, MarkerEntry>());
  const onSelectRef = useRef(onSelectPlace);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState("");
  onSelectRef.current = onSelectPlace;

  const visitedIds = useMemo(() => new Set(visits.map((visit) => visit.placeId)), [visits]);
  const markerModels = useMemo(
    () => buildExploreMarkerModels(places, selectedPlace?.id, visitedIds),
    [places, selectedPlace?.id, visitedIds],
  );
  const markerSetKey = markerModels.map((model) => `${model.placeId}:${model.position.join(",")}:${model.visited}`).join("|");

  useEffect(() => {
    if (!isAmapBrowserConfigured || !containerRef.current) return;
    let cancelled = false;
    setMapError("");
    void loadAmapBrowserApi()
      .then((AMap) => {
        if (cancelled || !containerRef.current) return;
        amapRef.current = AMap;
        mapRef.current = new AMap.Map(containerRef.current, {
          zoom: 11,
          center: [city.center.lng, city.center.lat],
          viewMode: "2D",
          mapStyle: document.documentElement.dataset.theme === "night" ? "amap://styles/dark" : undefined,
        });
        setMapReady(true);
      })
      .catch((error: unknown) => {
        if (!cancelled) setMapError(error instanceof Error ? error.message : "高德地图加载失败");
      });

    return () => {
      cancelled = true;
      markerEntriesRef.current.forEach((entry) => {
        entry.root.unmount();
        entry.marker.setMap(null);
      });
      markerEntriesRef.current.clear();
      mapRef.current?.destroy();
      mapRef.current = undefined;
      amapRef.current = undefined;
      setMapReady(false);
    };
  }, [city.center.lat, city.center.lng, city.id]);

  useEffect(() => {
    const map = mapRef.current;
    const AMap = amapRef.current;
    if (!mapReady || !map || !AMap) return;

    markerEntriesRef.current.forEach((entry) => {
      entry.root.unmount();
      entry.marker.setMap(null);
    });
    markerEntriesRef.current.clear();

    for (const model of markerModels) {
      const host = document.createElement("div");
      const root = createRoot(host);
      const marker = new AMap.Marker({
        map,
        position: model.position,
        title: model.place.name,
        content: host,
        extData: { placeId: model.placeId },
      });
      const entry: MarkerEntry = { marker, model, host, root };
      marker.on?.("click", () => onSelectRef.current(model.place));
      markerEntriesRef.current.set(model.placeId, entry);
    }

    const markers = [...markerEntriesRef.current.values()].map((entry) => entry.marker);
    if (markers.length === 1) {
      map.setCenter?.(markerModels[0].position);
      map.setZoom?.(15);
    } else if (markers.length > 1) {
      map.setFitView?.(markers);
    }
  }, [mapReady, markerSetKey]);

  useEffect(() => {
    const selectedId = selectedPlace?.id;
    markerEntriesRef.current.forEach((entry, placeId) => createPinContent(entry, placeId === selectedId));
    const selectedEntry = selectedId ? markerEntriesRef.current.get(selectedId) : undefined;
    if (selectedEntry) {
      mapRef.current?.setCenter?.(selectedEntry.model.position);
      mapRef.current?.setZoom?.(15);
    }
  }, [selectedPlace?.id, markerSetKey]);

  if (!isAmapBrowserConfigured || mapError) {
    return (
      <div className="grid min-h-[360px] place-items-center rounded-xl border border-[var(--qn-line)] bg-[var(--qn-surface)] p-8 text-center" data-testid="explore-map-fallback">
        <div className="max-w-sm space-y-3">
          <Map className="mx-auto text-[var(--qn-muted)]" size={36} />
          <p className="font-bold text-[var(--qn-ink)]">{mapError ? "地图服务暂时不可用" : "未配置高德地图 Key"}</p>
          <p className="text-xs leading-5 text-[var(--qn-muted)]">
            {mapError || "当前仍可使用右侧地点列表搜索、查看来源和开启规划；配置浏览器地图 Key 后会显示真实底图与 Marker。"}
          </p>
          {!isAmapBrowserConfigured && <Link to="/app/settings" className="ui-button ui-button-secondary"><Settings size={14} />查看服务配置</Link>}
        </div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-xl border border-[var(--qn-line)] bg-[var(--qn-surface-muted)]" data-testid="explore-map-canvas">
      <div ref={containerRef} className="h-[min(62vh,560px)] min-h-[360px] w-full" aria-label="高德探索地图" />
      {mapReady && markerModels.length === 0 && <div className="absolute inset-x-3 top-3 rounded-lg bg-[var(--qn-surface)] px-3 py-2 text-xs text-[var(--qn-muted)] border border-[var(--qn-line)]">当前结果没有可核验的真实坐标，因此未在地图上放置估算 Marker。</div>}
      <div className="absolute bottom-3 left-3 rounded-lg bg-[var(--qn-surface)] px-3 py-2 text-[11px] text-[var(--qn-muted)] border border-[var(--qn-line)]">
        <span className="font-bold text-[var(--qn-ink)]">Marker 图例：</span>冷色为当前选中地点 · 深色为已去足迹 · 仅显示真实坐标
      </div>
      <div className="absolute right-3 top-3 flex items-center gap-1 rounded-lg bg-[var(--qn-surface)] px-2.5 py-1.5 text-[10px] text-[var(--qn-muted)] border border-[var(--qn-line)]" data-testid="explore-marker-count"><MapPin size={12} className="text-[var(--qn-focus)]" />{markerModels.length} 个真实坐标</div>
    </div>
  );
}
