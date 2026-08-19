import type { GeoPoint, PlanningState, TransportMode } from "./contracts.ts";

export type WeatherDay = {
  date: string;
  status: "available" | "forecast-unavailable" | "error";
  description: string;
  minTemperatureC?: number;
  maxTemperatureC?: number;
  advice: string;
  source: "amap" | "unavailable";
};

export type RouteOption = {
  id: string;
  mode: "subway" | "taxi" | "driving" | "walking";
  title: string;
  durationMinutes: number;
  costText: string;
  detail: string;
  distanceMeters?: number;
  source: "amap";
};

export type AmapGateway = (kind: "weather" | "route", params: Record<string, string>) => Promise<{ ok: boolean; body: Record<string, unknown> }>;

export type WeatherRouteResult = {
  weatherByDate: WeatherDay[];
  routes: RouteOption[];
  mapState: "live" | "estimated" | "unavailable";
  fallbackReasons: string[];
};

const nextDate = (value: string) => {
  const date = new Date(`${value}T12:00:00+08:00`);
  date.setDate(date.getDate() + 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const datesBetween = (start?: string, end?: string) => {
  if (!start || !end || start > end) return [];
  const dates: string[] = [];
  let cursor = start;
  while (cursor <= end && dates.length < 14) {
    dates.push(cursor);
    cursor = nextDate(cursor);
  }
  return dates;
};

const weatherFromCast = (date: string, cast: Record<string, unknown>): WeatherDay => ({
  date,
  status: "available",
  description: String(cast.dayweather ?? cast.nightweather ?? "天气待确认"),
  minTemperatureC: Number(cast.nighttemp ?? 0),
  maxTemperatureC: Number(cast.daytemp ?? 0),
  advice: /雨|雪|高温|大风/.test(String(cast.dayweather ?? "")) ? "准备室内备选并临近出发再次确认。" : "可安排轻量户外活动，临近出发再次确认。",
  source: "amap",
});

const unavailable = (date: string, reason: string): WeatherDay => ({ date, status: "forecast-unavailable", description: "尚无可靠预报", advice: reason, source: "unavailable" });

const routeMode = (mode: TransportMode) => mode === "transit" ? "transit" : mode === "walking" ? "walking" : "driving";

export const runWeatherAndRouteAgent = async (
  state: PlanningState,
  destinationPoint: GeoPoint | undefined,
  cityId: string,
  gateway: AmapGateway,
): Promise<WeatherRouteResult> => {
  const dates = datesBetween(state.startDate, state.endDate);
  const fallbackReasons: string[] = [];
  let casts: Array<Record<string, unknown>> = [];
  const weatherResponse = await gateway("weather", { cityId, extensions: "all" }).catch(() => undefined);
  if (weatherResponse?.ok) {
    const forecast = (weatherResponse.body.forecasts as Array<Record<string, unknown>> | undefined)?.[0];
    casts = Array.isArray(forecast?.casts) ? forecast.casts.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object")) : [];
  } else {
    fallbackReasons.push("天气服务不可用");
  }
  const weatherByDate = dates.map((date) => {
    const cast = casts.find((item) => item.date === date);
    return cast ? weatherFromCast(date, cast) : unavailable(date, "该日期超出供应商预报范围或服务未返回，不用当前天气代替。");
  });

  const hasRealEndpoints = state.originPoint?.source === "amap" && destinationPoint?.source === "amap";
  let routes: RouteOption[] = [];
  if (hasRealEndpoints && state.transportMode) {
    const mode = routeMode(state.transportMode);
    const response = await gateway("route", {
      mode,
      origin: `${state.originPoint!.lng},${state.originPoint!.lat}`,
      destination: `${destinationPoint.lng},${destinationPoint.lat}`,
      city: cityId,
    }).catch(() => undefined);
    const route = response?.body.route as Record<string, unknown> | undefined;
    const raw = mode === "transit" ? (route?.transits as Array<Record<string, unknown>> | undefined)?.[0] : (route?.paths as Array<Record<string, unknown>> | undefined)?.[0];
    if (response?.ok && raw) {
      const duration = Number(raw.duration ?? 0);
      const distance = Number(raw.distance ?? 0);
      routes = [{
        id: `amap-${mode}`,
        mode: mode === "transit" ? "subway" : mode === "driving" && state.transportMode === "taxi" ? "taxi" : mode,
        title: state.transportMode === "taxi" ? "打车" : state.transportMode === "driving" ? "驾车" : state.transportMode === "walking" ? "步行" : "公共交通",
        durationMinutes: Number.isFinite(duration) ? Math.round(duration / 60) : 0,
        costText: mode === "transit" && raw.cost ? `约 ${raw.cost} 元` : mode === "driving" && route?.taxi_cost ? `打车约 ${route.taxi_cost} 元` : state.transportMode === "walking" ? "免费" : "以实时路况为准",
        detail: "路线来自高德代理，出发前请再次确认实时换乘与路况。",
        ...(Number.isFinite(distance) && distance > 0 ? { distanceMeters: distance } : {}),
        source: "amap",
      }];
    } else fallbackReasons.push("高德路线未返回有效路径");
  } else if (state.originPoint || destinationPoint) {
    fallbackReasons.push("起终点没有同时通过高德核验，未调用路线服务");
  }
  const mapState = hasRealEndpoints && routes.length > 0 ? "live" : state.originPoint || destinationPoint ? "estimated" : "unavailable";
  return { weatherByDate, routes, mapState, fallbackReasons };
};
