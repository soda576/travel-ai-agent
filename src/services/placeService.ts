import { beijingPlaces } from "../data/places.beijing";
import { beijingOsmPlaces } from "../data/places.beijing.osm";
import type { Place } from "../types/place";
import { isSupabaseConfigured, supabase } from "./supabaseClient";

const mergeUniquePlaces = (places: Place[]): Place[] => {
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  return places.filter((place) => {
    const normalizedName = place.name.replace(/\s+/g, "").toLowerCase();
    if (seenIds.has(place.id) || seenNames.has(normalizedName)) return false;
    seenIds.add(place.id);
    seenNames.add(normalizedName);
    return true;
  });
};

const allPlaces = mergeUniquePlaces([...beijingPlaces, ...beijingOsmPlaces]);
let cloudPlaces: Place[] | undefined;

const availablePlaces = () => {
  if (!cloudPlaces?.length) return allPlaces;
  const cloudIds = new Set(cloudPlaces.map((place) => place.id));
  return [...cloudPlaces, ...allPlaces.filter((place) => !cloudIds.has(place.id))];
};

type PlaceRow = {
  id: string;
  city_id: string;
  name: string;
  district: string;
  address: string;
  lat?: number | null;
  lng?: number | null;
  categories: string[];
  tags: string[];
  description: string;
  recommendation: string;
  best_for: string[];
  suitable_weather: string[];
  suitable_time: string[];
  estimated_duration_hours: number;
  estimated_cost_level: Place["estimatedCostLevel"];
  estimated_cost_text: string;
  indoor_outdoor: Place["indoorOutdoor"];
  crowd_level: Place["crowdLevel"];
  reservation_required: boolean;
  opening_hours_text: string;
  photo_url?: string | null;
  image_rights_note?: string | null;
  last_verified_at?: string | null;
  curation_status?: Place["curationStatus"] | null;
  second_stop_note?: string | null;
  nearby_place_ids?: string[] | null;
  is_hidden_gem?: boolean | null;
  is_date_friendly?: boolean | null;
  is_family_friendly?: boolean | null;
  is_night_friendly?: boolean | null;
};

const fromRow = (row: PlaceRow): Place => ({
  id: row.id,
  cityId: row.city_id,
  name: row.name,
  district: row.district,
  address: row.address,
  lat: row.lat ?? undefined,
  lng: row.lng ?? undefined,
  categories: row.categories,
  tags: row.tags,
  description: row.description,
  recommendation: row.recommendation,
  bestFor: row.best_for,
  suitableWeather: row.suitable_weather,
  suitableTime: row.suitable_time,
  estimatedDurationHours: row.estimated_duration_hours,
  estimatedCostLevel: row.estimated_cost_level,
  estimatedCostText: row.estimated_cost_text,
  indoorOutdoor: row.indoor_outdoor,
  crowdLevel: row.crowd_level,
  reservationRequired: row.reservation_required,
  openingHoursText: row.opening_hours_text,
  photoUrl: row.photo_url ?? undefined,
  imageRightsNote: row.image_rights_note ?? "图片来源待复核；上线前必须替换为自有、授权、用户上传或可商用素材。",
  lastVerifiedAt: row.last_verified_at ?? undefined,
  curationStatus: row.curation_status ?? "needsReview",
  secondStopNote: row.second_stop_note ?? undefined,
  nearbyPlaceIds: row.nearby_place_ids ?? [],
  isHiddenGem: row.is_hidden_gem ?? false,
  isDateFriendly: row.is_date_friendly ?? false,
  isFamilyFriendly: row.is_family_friendly ?? false,
  isNightFriendly: row.is_night_friendly ?? false,
});

export const placeService = {
  async hydrateFromCloud(cityId = "beijing"): Promise<void> {
    if (!isSupabaseConfigured || !supabase) return;
    const { data, error } = await supabase
      .from("places")
      .select("id, city_id, name, district, address, lat, lng, categories, tags, description, recommendation, best_for, suitable_weather, suitable_time, estimated_duration_hours, estimated_cost_level, estimated_cost_text, indoor_outdoor, crowd_level, reservation_required, opening_hours_text, photo_url, image_rights_note, last_verified_at, curation_status, second_stop_note, nearby_place_ids, is_hidden_gem, is_date_friendly, is_family_friendly, is_night_friendly")
      .eq("city_id", cityId)
      .order("name");
    if (error) throw error;
    if (data?.length) cloudPlaces = data.map((row) => fromRow(row as PlaceRow));
  },
  listPlaces(cityId = "beijing"): Place[] {
    return availablePlaces().filter((place) => place.cityId === cityId);
  },
  getPlace(placeId: string): Place | undefined {
    return availablePlaces().find((place) => place.id === placeId);
  },
  searchPlaces(query: string, cityId = "beijing"): Place[] {
    const text = query.trim().toLowerCase();
    const places = this.listPlaces(cityId);
    if (!text) return places.slice(0, 8);
    return places.filter((place) =>
      [place.name, place.district, place.description, ...place.tags, ...place.categories]
        .join(" ")
        .toLowerCase()
        .includes(text),
    );
  },
  nearbyPlaces(place: Place): Place[] {
    return (place.nearbyPlaceIds ?? [])
      .map((id) => this.getPlace(id))
      .filter((item): item is Place => Boolean(item));
  },
  findIndoorAlternative(place: Place): Place | undefined {
    return (
      this.nearbyPlaces(place).find((nearby) => nearby.indoorOutdoor !== "outdoor") ??
      this.listPlaces(place.cityId).find((item) => item.indoorOutdoor === "indoor" && item.district === place.district) ??
      this.listPlaces(place.cityId).find((item) => item.indoorOutdoor === "indoor")
    );
  },
  categories(cityId = "beijing"): string[] {
    return Array.from(new Set(this.listPlaces(cityId).flatMap((place) => place.categories)));
  },
};
