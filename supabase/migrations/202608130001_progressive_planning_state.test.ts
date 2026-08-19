import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("progressive planning state migration", () => {
  it("is additive and persists the v2 conversation payload", () => {
    const sql = readFileSync(new URL("./202608130001_progressive_planning_state.sql", import.meta.url), "utf8");
    expect(sql).toContain("add column if not exists planning_state jsonb");
    expect(sql).toContain("add column if not exists current_step text");
    expect(sql).toContain("add column if not exists structured_payload jsonb");
    expect(sql).toContain("kind in ('text', 'guide', 'status', 'question', 'confirmation')");
    expect(sql.toLowerCase()).not.toContain("drop table");
    expect(sql.toLowerCase()).not.toContain("drop column");
  });
});
