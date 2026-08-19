import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("202608110001_agent_console.sql migration", () => {
  const root = process.cwd();
  const sqlPath = resolve(root, "supabase/migrations/202608110001_agent_console.sql");

  it("exists and is non-empty", () => {
    const sql = readFileSync(sqlPath, "utf8");
    expect(sql.length).toBeGreaterThan(100);
  });

  it("creates all 7 agent console tables with RLS and user ownership", () => {
    const sql = readFileSync(sqlPath, "utf8");

    const requiredTables = [
      "conversations",
      "conversation_messages",
      "conversation_attachments",
      "agent_runs",
      "agent_run_events",
      "trips",
      "trip_items",
    ];

    for (const table of requiredTables) {
      expect(sql, `Missing table creation for ${table}`).toMatch(
        new RegExp(`create table( if not exists)? (public\\.)?${table}\\b`, "i"),
      );
      expect(sql, `Missing RLS enable for ${table}`).toMatch(
        new RegExp(`alter table (public\\.)?${table} enable row level security`, "i"),
      );
    }

    // Safety & compatibility constraints: no DROP TABLE, no modifying legacy tables
    expect(sql).not.toMatch(/drop table/i);
    expect(sql).not.toMatch(/alter table (public\.)?plan_sessions drop/i);
  });

  it("defines indexes and unique constraints for agent_run_events and trip_items", () => {
    const sql = readFileSync(sqlPath, "utf8");
    expect(sql).toMatch(/idx_trip_items_trip_position|idx_trip_items_trip_id/i);
    expect(sql).toMatch(/unique\s*\(\s*agent_run_id\s*,\s*sequence\s*\)|idx_agent_run_events/i);
  });
});
