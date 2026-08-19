import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const quote = (value) => `'${value.replaceAll("'", "''")}'`;
const nullableText = (value) => value ? quote(value) : "null";
const textArray = (values) => values?.length ? `array[${values.map(quote).join(", ")}]::text[]` : "array[]::text[]";

const row = (place) => `(
  ${[
    quote(place.id), quote(place.cityId), quote(place.name), quote(place.district), quote(place.address), place.lat ?? "null", place.lng ?? "null",
    textArray(place.categories), textArray(place.tags), quote(place.description), quote(place.recommendation), textArray(place.bestFor),
    textArray(place.suitableWeather), textArray(place.suitableTime), place.estimatedDurationHours, quote(place.estimatedCostLevel),
    quote(place.estimatedCostText), quote(place.indoorOutdoor), quote(place.crowdLevel), place.reservationRequired, quote(place.openingHoursText),
    nullableText(place.photoUrl), nullableText(place.imageRightsNote), nullableText(place.lastVerifiedAt), quote(place.curationStatus ?? "curated"),
    nullableText(place.secondStopNote), textArray(place.nearbyPlaceIds), place.isHiddenGem ?? false, place.isDateFriendly ?? false,
    place.isFamilyFriendly ?? false, place.isNightFriendly ?? false, quote("北京精选地点库；出发前请复核营业、票务与预约状态。"),
    nullableText(place.lastVerifiedAt), textArray(place.aliases),
  ].join(",\n  ")}
)`;

const updateColumns = [
  "city_id", "name", "district", "address", "lat", "lng", "categories", "tags", "description", "recommendation", "best_for",
  "suitable_weather", "suitable_time", "estimated_duration_hours", "estimated_cost_level", "estimated_cost_text", "indoor_outdoor",
  "crowd_level", "reservation_required", "opening_hours_text", "photo_url", "image_rights_note", "last_verified_at", "curation_status",
  "second_stop_note", "nearby_place_ids", "is_hidden_gem", "is_date_friendly", "is_family_friendly", "is_night_friendly", "source_note",
  "verified_at", "aliases",
];

export const buildCuratedPlaceSeed = (places) => `-- Generated from src/data/places.beijing.ts. Do not edit by hand.
insert into public.places (
  id, city_id, name, district, address, lat, lng, categories, tags, description,
  recommendation, best_for, suitable_weather, suitable_time, estimated_duration_hours,
  estimated_cost_level, estimated_cost_text, indoor_outdoor, crowd_level, reservation_required,
  opening_hours_text, photo_url, image_rights_note, last_verified_at, curation_status, second_stop_note,
  nearby_place_ids, is_hidden_gem, is_date_friendly, is_family_friendly, is_night_friendly,
  source_note, verified_at, aliases
) values
${places.map(row).join(",\n")}
on conflict (id) do update set
${updateColumns.map((column) => `  ${column} = excluded.${column}`).join(",\n")},
  updated_at = now();
`;

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { createServer } = await import("vite");
  const vite = await createServer({
    configFile: false,
    appType: "custom",
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true },
  });
  const { beijingPlaces } = await vite.ssrLoadModule("/src/data/places.beijing.ts");
  writeFileSync(new URL("../supabase/seeds/beijing_curated.sql", import.meta.url), buildCuratedPlaceSeed(beijingPlaces));
  await vite.close();
}
