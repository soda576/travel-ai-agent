import type { Place } from "../types/place";
import { cities } from "../data/cities";
import { placeService } from "./placeService";
import { resolveFunctionsBaseUrl, supabaseFunctionHeaders } from "./supabaseClient";

const functionsBaseUrl = resolveFunctionsBaseUrl(
  import.meta.env.VITE_API_BASE_URL as string | undefined,
  import.meta.env.VITE_SUPABASE_URL as string | undefined,
);
const osmIndexUrl = "/data/beijing-osm-poi-full.json";
let osmIndexPromise: Promise<OsmPoiRecord[]> | undefined;

type AmapPoi = {
  id?: string;
  name?: string;
  address?: string;
  adname?: string;
  location?: string;
  type?: string;
};

type OsmPoiRecord = Pick<
  Place,
  | "id"
  | "name"
  | "cityId"
  | "district"
  | "address"
  | "lat"
  | "lng"
  | "categories"
  | "tags"
  | "curationStatus"
> & {
  osmClass?: string;
  source: "OpenStreetMap";
  license: "Open Database License";
  attribution: string;
};

export type HybridPlaceSearchResult = {
  curated: Place[];
  poiCandidates: Place[];
};

const poiToPlace = (poi: AmapPoi, query: string, cityId: string): Place | undefined => {
  if (!poi.id || !poi.name) return undefined;
  const [lng, lat] = (poi.location ?? "").split(",").map(Number);
  const cityName = cities.find((city) => city.id === cityId)?.name ?? cityId;
  return {
    id: `amap-${poi.id}`,
    name: poi.name,
    cityId,
    district: poi.adname ?? cityName,
    address: poi.address || poi.name,
    lat: Number.isFinite(lat) ? lat : undefined,
    lng: Number.isFinite(lng) ? lng : undefined,
    categories: poi.type ? poi.type.split(";").slice(0, 2) : ["高德候选"],
    tags: [query, "待审核"],
    description: "来自高德 POI 搜索的候选地点，进入正式推荐前需要人工审核。",
    recommendation: "可作为扩展地点候选，建议补充真实标签、图片来源和适合天气。",
    bestFor: ["朋友", "情侣"],
    suitableWeather: ["晴天", "阴天", "雨天"],
    suitableTime: ["下午", "晚上"],
    estimatedDurationHours: 2,
    estimatedCostLevel: "low",
    estimatedCostText: "以现场为准",
    indoorOutdoor: "mixed",
    crowdLevel: "medium",
    reservationRequired: false,
    openingHoursText: "以高德/现场信息为准",
  };
};

const osmRecordToPlace = (record: OsmPoiRecord): Place => ({
  id: record.id,
  name: record.name,
  cityId: record.cityId,
  district: record.district,
  address: record.address,
  lat: record.lat,
  lng: record.lng,
  categories: record.categories?.length ? record.categories : ["OpenStreetMap"],
  tags: [...(record.tags ?? []), record.osmClass ?? "OSM"].slice(0, 8),
  description: `${record.name} 是 OpenStreetMap 收录的真实 POI 候选，带有公开地图坐标。`,
  recommendation: "可作为目的地搜索候选；进入推荐和攻略前应复核营业状态、门票、图片授权和路线适配。",
  bestFor: ["朋友", "一个人"],
  suitableWeather: ["晴天", "阴天", "雨天"],
  suitableTime: ["上午", "下午", "晚上"],
  estimatedDurationHours: 2,
  estimatedCostLevel: "low",
  estimatedCostText: "以官方或现场信息为准",
  indoorOutdoor: "mixed",
  crowdLevel: "medium",
  reservationRequired: false,
  openingHoursText: "以官方或现场公告为准，建议出发前二次确认",
  imageRightsNote: `${record.attribution}；数据依据 ${record.license} 使用。图片需使用自有、授权、用户上传或可商用素材。`,
  lastVerifiedAt: "2026-06-23",
  curationStatus: record.curationStatus ?? "needsReview",
  secondStopNote: "OpenStreetMap 全量候选尚未人工串联第二站；上线推荐前需复核周边路线。",
});

const loadOsmIndex = async (): Promise<OsmPoiRecord[]> => {
  if (!osmIndexPromise) {
    osmIndexPromise = fetch(osmIndexUrl)
      .then((response) => (response.ok ? response.json() : []))
      .then((data) => (Array.isArray(data) ? data as OsmPoiRecord[] : []))
      .catch(() => []);
  }
  return osmIndexPromise;
};

const searchOsmIndex = async (query: string, cityId: string): Promise<Place[]> => {
  const text = query.trim().toLowerCase();
  if (text.length < 2) return [];
  const records = await loadOsmIndex();
  const normalized = text.replace(/\s+/g, "");
  return records
    .filter((record) => record.cityId === cityId)
    .map((record) => {
      const haystack = [
        record.name,
        record.address,
        record.district,
        record.osmClass,
        ...(record.categories ?? []),
        ...(record.tags ?? []),
      ].join(" ").toLowerCase();
      const compact = haystack.replace(/\s+/g, "");
      const starts = record.name.toLowerCase().replace(/\s+/g, "").startsWith(normalized);
      const includes = compact.includes(normalized) || haystack.includes(text);
      return includes ? { record, score: starts ? 2 : 1 } : undefined;
    })
    .filter((item): item is { record: OsmPoiRecord; score: number } => Boolean(item))
    .sort((a, b) => b.score - a.score || a.record.name.localeCompare(b.record.name, "zh-Hans-CN"))
    .slice(0, 20)
    .map((item) => osmRecordToPlace(item.record));
};

export const poiSearchService = {
  async search(query: string, cityId = "beijing"): Promise<HybridPlaceSearchResult> {
    const curated = placeService.searchPlaces(query, cityId).filter((place) => place.curationStatus === "curated");
    const osmCandidates = await searchOsmIndex(query, cityId);
    if (!query.trim()) return { curated, poiCandidates: osmCandidates };
    try {
      const endpoint = functionsBaseUrl
        ? `${functionsBaseUrl}/places-search?q=${encodeURIComponent(query)}&cityId=${cityId}`
        : `/functions/v1/places-search?q=${encodeURIComponent(query)}&cityId=${cityId}`;
      const response = await fetch(endpoint, { headers: supabaseFunctionHeaders });
      if (!response.ok) return { curated, poiCandidates: osmCandidates };
      const data = (await response.json()) as { pois?: AmapPoi[] };
      const amapCandidates = (data.pois ?? []).map((poi) => poiToPlace(poi, query, cityId)).filter((place): place is Place => Boolean(place));
      const seen = new Set([...curated, ...osmCandidates].map((place) => place.name.replace(/\s+/g, "").toLowerCase()));
      return {
        curated,
        poiCandidates: [
          ...osmCandidates,
          ...amapCandidates.filter((place) => !seen.has(place.name.replace(/\s+/g, "").toLowerCase())),
        ].slice(0, 30),
      };
    } catch {
      return { curated, poiCandidates: osmCandidates };
    }
  },
};
