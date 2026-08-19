import type { GeoPoint, RouteOption } from "../types/route";
import type { Place } from "../types/place";
import { cities } from "../data/cities";
import { resolveFunctionsBaseUrl, supabaseFunctionHeaders } from "./supabaseClient";

const functionsBaseUrl = resolveFunctionsBaseUrl(
  import.meta.env.VITE_API_BASE_URL as string | undefined,
  import.meta.env.VITE_SUPABASE_URL as string | undefined,
);

const cityNameFor = (cityId: string) => cities.find((city) => city.id === cityId)?.name ?? cityId;

const fetchAmapJson = async (url: string) => {
  try {
    const response = await fetch(url, { headers: supabaseFunctionHeaders });
    if (!response.ok) return undefined;
    return await response.json();
  } catch {
    return undefined;
  }
};

export const canUseAmapRoute = (origin: GeoPoint, destination: GeoPoint) =>
  origin.source === "amap" && destination.source === "amap";

export interface MapService {
  geocode(address: string, cityId?: string): Promise<GeoPoint | undefined>;
  getTransitRoute(origin: GeoPoint, destination: GeoPoint, cityId?: string): Promise<RouteOption[]>;
  getDrivingRoute(origin: GeoPoint, destination: GeoPoint, cityId?: string): Promise<RouteOption[]>;
  getWalkingRoute(origin: GeoPoint, destination: GeoPoint, cityId?: string): Promise<RouteOption[]>;
  getRouteForTransport(mode: "transit" | "driving" | "taxi" | "walking", origin: GeoPoint, destination: GeoPoint, cityId?: string): Promise<RouteOption[]>;
  searchNearby(point: GeoPoint, category: string): Promise<Place[]>;
}

export const mapService: MapService = {
  async geocode(address: string, cityId = "beijing"): Promise<GeoPoint | undefined> {
    if (functionsBaseUrl) {
      const data = await fetchAmapJson(`${functionsBaseUrl}/amap-proxy?kind=geocode&address=${encodeURIComponent(address)}&city=${encodeURIComponent(cityNameFor(cityId))}`);
      const location = data?.geocodes?.[0]?.location as string | undefined;
      if (location) {
        const [lng, lat] = location.split(",").map(Number);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          return { lat, lng, label: data.geocodes?.[0]?.formatted_address ?? address, source: "amap" };
        }
      }
    }
    return undefined;
  },
  async getTransitRoute(origin: GeoPoint, destination: GeoPoint, cityId = "beijing"): Promise<RouteOption[]> {
    if (functionsBaseUrl && canUseAmapRoute(origin, destination)) {
      const url = `${functionsBaseUrl}/amap-proxy?kind=route&mode=transit&origin=${origin.lng},${origin.lat}&destination=${destination.lng},${destination.lat}&city=${encodeURIComponent(cityNameFor(cityId))}`;
      const data = await fetchAmapJson(url);
      const transit = data?.route?.transits?.[0];
      if (transit) {
        return [{
          id: "subway",
          mode: "subway",
          title: "公共交通",
          durationMinutes: Math.round(Number(transit.duration ?? 2700) / 60),
          costText: transit.cost ? `约 ${transit.cost} 元` : "以实际票价为准",
          detail: "根据高德路线规划返回，出发前建议再次确认实时换乘。",
          distanceMeters: Number(transit.distance) || undefined,
          source: "amap",
        }];
      }
    }
    return [
      {
        id: "subway",
        mode: "subway",
        title: "地铁优先",
        durationMinutes: 45,
        costText: "约 5-8 元",
        detail: "优先选择地铁到达附近站点，再步行 8-15 分钟，适合不想堵车的周末。",
        source: "rules",
      },
    ];
  },
  async getDrivingRoute(origin: GeoPoint, destination: GeoPoint, _cityId = "beijing"): Promise<RouteOption[]> {
    if (functionsBaseUrl && canUseAmapRoute(origin, destination)) {
      const url = `${functionsBaseUrl}/amap-proxy?kind=route&mode=driving&origin=${origin.lng},${origin.lat}&destination=${destination.lng},${destination.lat}`;
      const data = await fetchAmapJson(url);
      const path = data?.route?.paths?.[0];
      if (path) {
        return [{
          id: "taxi",
          mode: "taxi",
          title: "打车/自驾",
          durationMinutes: Math.round(Number(path.duration ?? 2100) / 60),
          costText: data.route?.taxi_cost ? `打车约 ${data.route.taxi_cost} 元` : "费用以实时路况为准",
          detail: path.strategy ?? "根据高德驾车路线规划返回。",
          warnings: ["高峰期请以实时路况为准"],
          distanceMeters: Number(path.distance) || undefined,
          source: "amap",
        }];
      }
    }
    return [
      {
        id: "taxi",
        mode: "taxi",
        title: "打车/自驾",
        durationMinutes: 35,
        costText: "打车约 45-90 元",
        detail: "适合两人以上或天气不好时选择，热门商圈建议提前看停车位。",
        warnings: ["周末下午可能拥堵"],
        source: "rules",
      },
    ];
  },
  async getWalkingRoute(origin: GeoPoint, destination: GeoPoint, _cityId = "beijing"): Promise<RouteOption[]> {
    if (functionsBaseUrl && canUseAmapRoute(origin, destination)) {
      const url = `${functionsBaseUrl}/amap-proxy?kind=route&mode=walking&origin=${origin.lng},${origin.lat}&destination=${destination.lng},${destination.lat}`;
      const data = await fetchAmapJson(url);
      const path = data?.route?.paths?.[0];
      if (path) {
        return [{
          id: "walk",
          mode: "walking",
          title: "步行串联",
          durationMinutes: Math.round(Number(path.duration ?? 1200) / 60),
          costText: "免费",
          detail: "适合目的地周边短距离串联。",
          distanceMeters: Number(path.distance) || undefined,
          source: "amap",
        }];
      }
    }
    return [
      {
        id: "walk",
        mode: "walking",
        title: "步行/骑行串联",
        durationMinutes: 18,
        costText: "免费或共享单车",
        detail: "适合目的地周边第二站串联，路线不赶，边走边拍照。",
        source: "rules",
      },
    ];
  },
  async getRouteForTransport(mode, origin, destination, cityId = "beijing"): Promise<RouteOption[]> {
    if (mode === "transit") return this.getTransitRoute(origin, destination, cityId);
    if (mode === "walking") return this.getWalkingRoute(origin, destination, cityId);
    return this.getDrivingRoute(origin, destination, cityId);
  },
  async searchNearby(point: GeoPoint, category: string): Promise<Place[]> {
    if (functionsBaseUrl) {
      const data = await fetchAmapJson(`${functionsBaseUrl}/amap-proxy?kind=nearby&location=${point.lng},${point.lat}&keywords=${encodeURIComponent(category)}`);
      if (data?.pois?.length) {
        return data.pois.slice(0, 4).map((poi: { id: string; name: string; address?: string; location?: string }) => ({
          id: `amap-${poi.id}`,
          name: poi.name,
          cityId: "beijing",
          district: "附近",
          address: poi.address || poi.name,
          categories: [category],
          tags: ["附近", category],
          description: "来自高德附近搜索的候选点，建议出发前复核营业状态。",
          recommendation: "适合作为顺路补充点。",
          bestFor: ["朋友", "情侣"],
          suitableWeather: ["晴天", "阴天", "雨天"],
          suitableTime: ["下午", "晚上"],
          estimatedDurationHours: 1,
          estimatedCostLevel: "low",
          estimatedCostText: "以现场为准",
          indoorOutdoor: "mixed",
          crowdLevel: "medium",
          reservationRequired: false,
          openingHoursText: "以高德/现场信息为准",
        }));
      }
    }
    return [];
  },
};
