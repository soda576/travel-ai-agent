import type { Place } from "../types/place";

export type ExploreMarkerModel = {
  placeId: string;
  place: Place;
  position: [number, number];
  selected: boolean;
  visited: boolean;
  label?: string;
};

const hasRejectedCoordinateSource = (source?: string) => /mock|estimated/i.test(source ?? "");

export const isMapEligiblePlace = (place: Place): boolean => Number.isFinite(place.lat)
  && Number.isFinite(place.lng)
  && !hasRejectedCoordinateSource(place.verificationSource);

export const buildExploreMarkerModels = (
  places: Place[],
  selectedPlaceId?: string,
  visitedIds: ReadonlySet<string> = new Set(),
  limit = 30,
): ExploreMarkerModel[] => places
  .filter(isMapEligiblePlace)
  .slice(0, limit)
  .map((place) => ({
    placeId: place.id,
    place,
    position: [place.lng!, place.lat!],
    selected: place.id === selectedPlaceId,
    visited: visitedIds.has(place.id),
    ...(place.id === selectedPlaceId ? { label: place.name } : {}),
  }));
