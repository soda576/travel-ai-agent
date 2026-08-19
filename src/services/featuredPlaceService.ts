import type { Place } from "../types/place";
import { placeService } from "./placeService";

// The default explore view is an editorial entry point, not a dump of the
// public POI index. Keep the order explicit so new seed rows cannot silently
// push the city's landmarks below review-only or noisy records.
const BEIJING_FEATURED_ORDER = [
  "forbidden-city",
  "tiananmen-square",
  "temple-of-heaven",
  "summer-palace",
  "badaling-great-wall",
  "mutianyu-great-wall",
  "national-museum",
  "jingshan-park",
  "beihai-park",
  "prince-gong-mansion",
  "lama-temple",
  "nanluoguxiang",
  "old-summer-palace",
  "olympic-forest-park",
  "798",
  "qianmen",
] as const;

const normalizeName = (value: string) => value.replace(/\s+/g, "").toLowerCase();

const isDefaultNoise = (place: Place) => /示例|埃菲尔铁塔|曼谷大皇宫|泰姬陵/.test(place.name);

export const listFeaturedPlaces = (cityId = "beijing", limit = 24): Place[] => {
  const ranked = new Map<string, number>(BEIJING_FEATURED_ORDER.map((id, index) => [id, index]));
  const curated = placeService
    .listPlaces(cityId)
    .filter((place) => place.curationStatus === "curated" && !isDefaultNoise(place));
  const deduped = new Map<string, Place>();
  curated.forEach((place) => deduped.set(normalizeName(place.name), place));

  return [...deduped.values()]
    .sort((left, right) => {
      const leftRank = ranked.get(left.id) ?? Number.MAX_SAFE_INTEGER;
      const rightRank = ranked.get(right.id) ?? Number.MAX_SAFE_INTEGER;
      return leftRank - rightRank || left.name.localeCompare(right.name, "zh-Hans-CN");
    })
    .slice(0, limit);
};

export const isCuratedPlace = (place: Place) => place.curationStatus === "curated";
