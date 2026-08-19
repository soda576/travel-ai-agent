import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Bus, CarTaxiFront, Footprints, Map, MapPin, Settings } from "lucide-react";
import { Link } from "react-router-dom";
import type { GuidePlan } from "../../types/route";
import type { GuideMapModel } from "../../services/guideMapModel";
import { canUseAmapRoute } from "../../services/mapService";
import { cities } from "../../data/cities";
import { isAmapBrowserConfigured, loadAmapBrowserApi, type AMapInstance, type AMapRouteSearch } from "../../services/amapBrowserService";

type RouteMode = "transit" | "driving" | "walking";

const modes: Array<{ id: RouteMode; label: string; icon: typeof Bus }> = [
  { id: "transit", label: "公交地铁", icon: Bus },
  { id: "driving", label: "打车驾车", icon: CarTaxiFront },
  { id: "walking", label: "步行", icon: Footprints },
];

export default function RouteMap({ guide, model }: { guide?: GuidePlan; model?: GuideMapModel }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<RouteMode>("transit");
  const [error, setError] = useState("");

  const originPoint = model ? model.originPoint : guide?.originPoint;
  const destinationPoint = model ? model.destinationPoint : guide?.destinationPoint;
  const transportOptions = model ? model.transportOptions : (guide?.transportOptions || []);
  const destinationLabel = model ? model.destinationLabel : (guide?.place.name || "目的地");
  const dataState = model
    ? model.dataState
    : (guide?.originPoint && guide.destinationPoint && canUseAmapRoute(guide.originPoint, guide.destinationPoint) && guide.transportOptions.some((option) => option.source === "amap")
      ? "live"
      : guide?.originPoint && guide.destinationPoint ? "estimated" : "unavailable");

  const hasCoords = Boolean(
    originPoint &&
    destinationPoint &&
    typeof originPoint.lat === "number" &&
    typeof originPoint.lng === "number" &&
    typeof destinationPoint.lat === "number" &&
    typeof destinationPoint.lng === "number"
  );
  const canRenderLiveMap = Boolean(
    hasCoords &&
      originPoint &&
      destinationPoint &&
      dataState === "live" &&
      canUseAmapRoute(originPoint, destinationPoint),
  );

  const activeOption = useMemo(() => transportOptions.find((option) => {
    if (mode === "transit") return option.mode === "subway";
    if (mode === "driving") return option.mode === "taxi" || option.mode === "driving";
    return option.mode === "walking";
  }), [transportOptions, mode]);

  useEffect(() => {
    if (!isAmapBrowserConfigured || !containerRef.current || !canRenderLiveMap || !originPoint || !destinationPoint) return;
    let cancelled = false;
    let map: AMapInstance | undefined;
    let route: AMapRouteSearch | undefined;

    setError("");
    void loadAmapBrowserApi()
      .then((AMap) => {
        if (cancelled || !containerRef.current) return;
        map = new AMap.Map(containerRef.current, {
          zoom: 12,
          center: [destinationPoint.lng, destinationPoint.lat],
          viewMode: "2D",
        });
        AMap.plugin(["AMap.Scale", "AMap.ToolBar", "AMap.Driving", "AMap.Transfer", "AMap.Walking"], () => {
          if (cancelled || !map) return;
          map.addControl(new AMap.Scale());
          map.addControl(new AMap.ToolBar({ position: "RB" }));
          if (mode === "driving") route = new AMap.Driving({ map, hideMarkers: false });
          else if (mode === "walking") route = new AMap.Walking({ map, hideMarkers: false });
          else {
            const transitCity = model?.cityId ? cities.find((city) => city.id === model.cityId)?.name : undefined;
            route = new AMap.Transfer({ map, ...(transitCity ? { city: transitCity } : {}), hideMarkers: false });
          }
          route.search(
            [originPoint.lng, originPoint.lat],
            [destinationPoint.lng, destinationPoint.lat],
          );
        });
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "地图加载失败"));

    return () => {
      cancelled = true;
      route?.clear?.();
      map?.destroy();
    };
  }, [destinationPoint?.lat, destinationPoint?.lng, originPoint?.lat, originPoint?.lng, mode, canRenderLiveMap, model?.cityId]);

  if (!hasCoords) {
    return (
      <div className="overflow-hidden rounded-xl border border-[var(--qn-line)] bg-[var(--qn-surface)] p-6 text-center text-xs text-[var(--qn-muted)]">
        <MapPin className="mx-auto mb-2 w-6 h-6 text-[var(--qn-muted)]" />
        <p className="font-bold text-[var(--qn-ink)] text-sm">暂无可核验路线坐标</p>
        <p className="mt-1">当前方案没有可核验的起点/终点坐标，您可从【探索】页重新搜索定位并开启对话。</p>
      </div>
    );
  }

  const footerStateText =
    dataState === "live"
      ? "高德实时路线数据"
      : dataState === "estimated"
      ? "本地路线估算"
      : "暂无可核验路线";

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--qn-line)] bg-[var(--qn-surface)]">
      <div className="grid grid-cols-3 border-b border-[var(--qn-line)]">
        {modes.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setMode(id)}
            aria-pressed={mode === id}
            className={`flex min-h-11 items-center justify-center gap-2 border-r border-[var(--qn-line)] px-2 text-xs font-semibold last:border-r-0 ${
              mode === id ? "bg-[var(--qn-surface-muted)] text-[var(--qn-ink)]" : "text-[var(--qn-muted)]"
            }`}
          >
            <Icon size={15} />{label}
          </button>
        ))}
      </div>

      {isAmapBrowserConfigured && canRenderLiveMap ? (
        <div className="relative">
          <div ref={containerRef} className="h-[280px] w-full bg-[var(--qn-surface-muted)]" aria-label="高德路线地图" />
          {error && (
            <div className="absolute inset-x-4 top-4 flex items-start gap-2 border border-[color-mix(in_srgb,var(--qn-error)_45%,transparent)] bg-[var(--qn-surface)] p-3 text-sm text-[var(--qn-error)]">
              <AlertCircle className="mt-0.5 shrink-0" size={16} />{error}
            </div>
          )}
        </div>
      ) : (
        <div className="map-grid grid min-h-[220px] place-items-center bg-[var(--qn-surface-muted)] p-6 text-center">
          <div className="max-w-xs">
            <Map className="mx-auto text-[var(--qn-muted)]" size={30} />
            <p className="mt-3 font-bold text-sm text-[var(--qn-ink)]">{dataState === "estimated" ? "当前仅有本地路线估算" : "真实路线地图尚未连接"}</p>
            <p className="mt-1 text-xs leading-5 text-[var(--qn-muted)]">
              {dataState === "estimated" ? "坐标或路线尚未通过高德核验，不会发送到地图服务。" : "配置高德 Web JS Key，并完成真实起终点定位后，这里会显示路线。"}
            </p>
            <Link to="/app/settings" className="mt-3 ui-button ui-button-secondary">
              <Settings size={14} />前往控制台设置
            </Link>
          </div>
        </div>
      )}

      <div className="border-t border-[var(--qn-line)] p-3.5">
        <p className="text-xs font-bold text-[var(--qn-ink)]">
          {originPoint?.label ?? "出发地"} → {destinationPoint?.label ?? destinationLabel}
        </p>
        <div className="mt-1.5 flex flex-wrap justify-between gap-2 text-[11px] text-[var(--qn-muted)]">
          <span>{activeOption ? `${activeOption.durationMinutes} 分钟 · ${activeOption.costText}` : "未提供此交通路线"}</span>
          <span>{isAmapBrowserConfigured && canRenderLiveMap ? "高德地图 JS API" : "未发送地图请求"} · {footerStateText}</span>
        </div>
      </div>
    </div>
  );
}
