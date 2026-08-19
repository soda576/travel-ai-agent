import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("adds every field selected by placeService", () => {
  const sql = readFileSync(new URL("./202608100001_curated_place_metadata.sql", import.meta.url), "utf8");

  for (const column of ["image_rights_note", "last_verified_at", "curation_status", "second_stop_note", "aliases"]) {
    expect(sql).toContain(column);
  }
});
