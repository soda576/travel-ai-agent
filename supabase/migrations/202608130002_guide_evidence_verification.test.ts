import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("guide evidence and verification migration", () => {
  it("adds evidence fields and prevents guest reads", () => {
    const sql = readFileSync(new URL("./202608130002_guide_evidence_verification.sql", import.meta.url), "utf8");
    expect(sql).toContain("add column if not exists evidence jsonb");
    expect(sql).toContain("add column if not exists verification jsonb");
    expect(sql).toContain("add column if not exists planning_state jsonb");
    expect(sql).toMatch(/user_id is not null and auth\.uid\(\) = user_id/i);
    expect(sql.toLowerCase()).not.toContain("drop table");
  });
});
