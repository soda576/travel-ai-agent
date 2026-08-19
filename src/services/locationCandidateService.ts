import type { GeoPoint } from "../types/route";
import { mapService } from "./mapService";
import { poiSearchService } from "./poiSearchService";

export type LocationCandidate = {
  candidateId: string;
  label: string;
  address: string;
  point: GeoPoint;
  source: "amap";
  confidence: "high" | "medium";
};

export const searchLocationCandidates = async (query: string, cityId = "beijing"): Promise<LocationCandidate[]> => {
  const clean = query.trim();
  if (clean.length < 2) return [];
  const result = await poiSearchService.search(clean, cityId).catch(() => ({ curated: [], poiCandidates: [] }));
  const poiCandidates = result.poiCandidates
    .filter((place) => place.id.startsWith("amap-") && Number.isFinite(place.lat) && Number.isFinite(place.lng))
    .slice(0, 8)
    .map((place) => ({
      candidateId: place.id,
      label: place.name,
      address: place.address,
      point: { lat: place.lat as number, lng: place.lng as number, label: place.address, source: "amap" as const },
      source: "amap" as const,
      confidence: "high" as const,
    }));

  if (poiCandidates.length > 0) return poiCandidates;

  const geocoded = await mapService.geocode(clean, cityId).catch(() => undefined);
  if (!geocoded || geocoded.source !== "amap" || !Number.isFinite(geocoded.lat) || !Number.isFinite(geocoded.lng)) return [];

  const address = geocoded.label || clean;
  return [{
    candidateId: `amap-geocode-${clean}`,
    label: address,
    address,
    point: { ...geocoded, source: "amap" },
    source: "amap",
    confidence: "medium",
  }];
};
