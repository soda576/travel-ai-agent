import type { GeoPoint, PlanningState } from "./contracts.ts";

export type VerifiedPlace = {
  id: string;
  name: string;
  address: string;
  source: "curated" | "amap";
  curationStatus: "curated" | "needsReview";
  destinationPoint?: GeoPoint;
  nearbyPlaceNames: string[];
  /** Curated place facts that may become verified facts. */
  openingHoursText?: string;
  reservationRequired?: boolean;
  estimatedCostText?: string;
};

export type PlaceVerificationGateway = (kind: "places" | "geocode", params: Record<string, string>) => Promise<{ ok: boolean; body: Record<string, unknown> }>;

export type PlaceVerificationResult = {
  place?: VerifiedPlace;
  allowedPlaceNames: string[];
  destinationPoint?: GeoPoint;
  status: "verified" | "unresolved" | "fallback";
  reason?: string;
};

const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
const candidateName = (value: Record<string, unknown>) => text(value.name);

export const verifyDestination = async (state: PlanningState, cityId: string, gateway: PlaceVerificationGateway): Promise<PlaceVerificationResult> => {
  const query = state.destination?.trim();
  if (!query) return { allowedPlaceNames: [], status: "unresolved", reason: "destination missing" };
  const search = await gateway("places", { q: query, cityId }).catch(() => undefined);
  const curated = search?.ok && Array.isArray(search.body.curated) ? search.body.curated as Array<Record<string, unknown>> : [];
  const pois = search?.ok && Array.isArray(search.body.pois) ? search.body.pois as Array<Record<string, unknown>> : [];
  const normalized = query.replace(/\s+/g, "").toLowerCase();
  const curatedCandidate = curated.find((candidate) => candidateName(candidate).replace(/\s+/g, "").toLowerCase().includes(normalized) || normalized.includes(candidateName(candidate).replace(/\s+/g, "").toLowerCase()));
  const poiCandidate = pois.find((candidate) => candidateName(candidate).replace(/\s+/g, "").toLowerCase().includes(normalized) || normalized.includes(candidateName(candidate).replace(/\s+/g, "").toLowerCase()));
  const candidate = curatedCandidate ?? poiCandidate;
  if (!candidate) return { allowedPlaceNames: [query], status: "fallback", reason: search ? "no verified place candidate" : "places service unavailable" };

  const isCurated = candidate === curatedCandidate;
  const name = candidateName(candidate) || query;
  const address = text(candidate.address) || name;
  const nearbyPlaceNames = Array.isArray(candidate.nearby_place_names) ? candidate.nearby_place_names.filter((value): value is string => typeof value === "string").slice(0, 5) : [];
  let destinationPoint: GeoPoint | undefined;
  const location = text(candidate.location).split(",").map(Number);
  if (!isCurated && Number.isFinite(location[0]) && Number.isFinite(location[1])) {
    destinationPoint = { lng: location[0], lat: location[1], label: address, source: "amap" };
  } else {
    const geocoded = await gateway("geocode", { address, city: cityId }).catch(() => undefined);
    const geocode = geocoded?.ok && Array.isArray(geocoded.body.geocodes) ? geocoded.body.geocodes[0] as Record<string, unknown> | undefined : undefined;
    const point = text(geocode?.location).split(",").map(Number);
    if (Number.isFinite(point[0]) && Number.isFinite(point[1])) destinationPoint = { lng: point[0], lat: point[1], label: text(geocode?.formatted_address) || address, source: "amap" };
  }
  const place: VerifiedPlace = {
    id: text(candidate.id) || `place-${name}`,
    name,
    address,
    source: isCurated ? "curated" : "amap",
    curationStatus: isCurated ? "curated" : "needsReview",
    ...(destinationPoint ? { destinationPoint } : {}),
    nearbyPlaceNames,
    ...(isCurated && typeof candidate.opening_hours_text === "string" && candidate.opening_hours_text ? { openingHoursText: text(candidate.opening_hours_text) } : {}),
    ...(isCurated && typeof candidate.reservation_required === "boolean" ? { reservationRequired: Boolean(candidate.reservation_required) } : {}),
    ...(isCurated && typeof candidate.estimated_cost_text === "string" && candidate.estimated_cost_text ? { estimatedCostText: text(candidate.estimated_cost_text) } : {}),
  };
  return {
    place,
    allowedPlaceNames: [name, ...nearbyPlaceNames],
    ...(destinationPoint ? { destinationPoint } : {}),
    status: destinationPoint ? "verified" : "fallback",
    ...(destinationPoint ? {} : { reason: "place candidate has no verified coordinates" }),
  };
};
