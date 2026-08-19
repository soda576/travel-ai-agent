import { expect, it } from "vitest";
import { beijingPlaces } from "../src/data/places.beijing";
import { buildCuratedPlaceSeed } from "./generate-curated-place-seed.mjs";

it("emits an idempotent seed row for every curated Beijing place", () => {
  const sql = buildCuratedPlaceSeed(beijingPlaces);

  expect(beijingPlaces.length).toBeGreaterThanOrEqual(98);
  expect(beijingPlaces.some((place) => place.id === "nanluoguxiang")).toBe(true);
  expect(sql).toContain("on conflict (id) do update");
  expect(sql).toContain("'nanluoguxiang'");
  expect((sql.match(/\n\(/g) ?? []).length).toBe(beijingPlaces.length);
});
