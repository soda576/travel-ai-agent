# Beijing Live API Chain Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Beijing travel flow use a populated Supabase catalog and deployed Amap, Tavily, and DeepSeek Edge Functions, then verify the real end-to-end responses.

**Architecture:** The TypeScript curated catalog remains the source of truth for the shipped fallback. A small generator imports that catalog and emits idempotent SQL for Supabase. A schema migration adds the metadata columns consumed by the frontend, and the deployed search function calls Tavily server-side, returning only sanitised link metadata and summaries.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, Supabase Postgres and Edge Functions, Amap Web Service API, Tavily, DeepSeek-compatible API.

## Global Constraints

- Keep private keys only in Supabase Edge Function Secrets; never put them in `VITE_` variables, source, SQL, or Git.
- Preserve `src/data/places.beijing.ts` as the local fallback and use it as the generated seed source.
- Store only Tavily titles, HTTP(S) links and bounded summaries; do not scrape or persist third-party full text or images.
- Deploy only to project ref `saehyidiktwlbwnhbaxi`.
- Every real API result must identify a source or an explicit fallback.

---

### Task 1: Add test tooling and deterministic curated-seed generator

**Files:**
- Modify: `package.json`, `package-lock.json`
- Create: `scripts/generate-curated-place-seed.ts`
- Create: `scripts/generate-curated-place-seed.test.ts`

**Interfaces:**
- Produces `buildCuratedPlaceSeed(places: Place[]): string` and a CLI that writes `supabase/seeds/beijing_curated.sql`.
- The SQL uses `insert into public.places (...) values (...) on conflict (id) do update` and preserves all curated Place fields.

- [ ] **Step 1: Write the failing generator test**

```ts
import { expect, it } from "vitest";
import { beijingPlaces } from "../src/data/places.beijing";
import { buildCuratedPlaceSeed } from "./generate-curated-place-seed";

it("emits an idempotent seed row for every curated Beijing place", () => {
  const sql = buildCuratedPlaceSeed(beijingPlaces);
  expect(beijingPlaces).toHaveLength(98);
  expect(sql).toContain("on conflict (id) do update");
  expect(sql).toContain("'nanluoguxiang'");
  expect((sql.match(/\n\('/g) ?? []).length).toBe(beijingPlaces.length);
});
```

- [ ] **Step 2: Run the test and verify RED**

Run: `npm test -- scripts/generate-curated-place-seed.test.ts`

- [ ] **Step 3: Implement the generator and generate the SQL seed**

```ts
export const buildCuratedPlaceSeed = (places: Place[]) => {
  // Quote strings, map camelCase Place fields to public.places columns,
  // and create a single idempotent upsert statement.
};
```

- [ ] **Step 4: Run the focused test and generated SQL sanity check**

Run: `npm test -- scripts/generate-curated-place-seed.test.ts && npm run seed:beijing:curated`

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json scripts/generate-curated-place-seed.ts scripts/generate-curated-place-seed.test.ts supabase/seeds/beijing_curated.sql
git commit -m "feat: generate curated Beijing Supabase seed"
```

### Task 2: Align the Supabase schema with the frontend Place contract

**Files:**
- Create: `supabase/migrations/202608100001_curated_place_metadata.sql`
- Create: `supabase/migrations/202608100001_curated_place_metadata.test.mjs`

**Interfaces:**
- Adds `image_rights_note`, `last_verified_at`, `curation_status`, `second_stop_note`, and `aliases` to `public.places` without data loss.
- `curation_status` is constrained to `curated`, `needsReview`, or `amapCandidate`.

- [ ] **Step 1: Write a failing migration contract test**

```js
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";

test("curated-place migration adds every field selected by placeService", () => {
  const sql = readFileSync(new URL("./202608100001_curated_place_metadata.sql", import.meta.url), "utf8");
  for (const column of ["image_rights_note", "last_verified_at", "curation_status", "second_stop_note", "aliases"]) assert.match(sql, new RegExp(column));
});
```

- [ ] **Step 2: Run the contract test and verify RED**

Run: `node --test supabase/migrations/202608100001_curated_place_metadata.test.mjs`

- [ ] **Step 3: Add the idempotent schema migration**

```sql
alter table public.places add column if not exists image_rights_note text;
alter table public.places add column if not exists last_verified_at date;
alter table public.places add column if not exists curation_status text not null default 'curated'
  check (curation_status in ('curated', 'needsReview', 'amapCandidate'));
alter table public.places add column if not exists second_stop_note text;
alter table public.places add column if not exists aliases text[] not null default '{}';
```

- [ ] **Step 4: Run the contract test and apply migration plus generated seed to Supabase**

Run: `node --test supabase/migrations/202608100001_curated_place_metadata.test.mjs && npx supabase db execute --project-ref saehyidiktwlbwnhbaxi --file supabase/migrations/202608100001_curated_place_metadata.sql`

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/202608100001_curated_place_metadata.sql supabase/migrations/202608100001_curated_place_metadata.test.mjs
git commit -m "feat: align curated place schema"
```

### Task 3: Enable and test Tavily inspiration search in the Edge Function

**Files:**
- Modify: `supabase/functions/inspiration-search/index.ts`
- Create: `supabase/functions/inspiration-search/sanitize.ts`
- Create: `supabase/functions/inspiration-search/sanitize.test.ts`

**Interfaces:**
- `sanitizeTavilyResults(results, placeName?)` returns only article records with HTTP(S) `sourceUrl` and max 500-character `summary`.
- The function sends Tavily requests only if `SEARCH_PROVIDER=tavily` and `TAVILY_API_KEY` exist; otherwise returns `{ articles: [], source: "fallback" }`.

- [ ] **Step 1: Write the failing sanitization test**

```ts
expect(sanitizeTavilyResults([{ title: "南锣鼓巷", url: "javascript:alert(1)" }])).toEqual([]);
expect(sanitizeTavilyResults([{ title: "南锣鼓巷", url: "https://example.com", content: "旅".repeat(540) }])[0].summary).toHaveLength(500);
```

- [ ] **Step 2: Run the focused test and verify RED**

Run: `npm test -- supabase/functions/inspiration-search/sanitize.test.ts`

- [ ] **Step 3: Implement the bounded sanitiser and Tavily provider branch**

```ts
const response = await fetch("https://api.tavily.com/search", {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${tavilyApiKey}` },
  body: JSON.stringify({ query, search_depth: "basic", max_results: 5, include_raw_content: false, include_images: false, safe_search: true }),
  signal: AbortSignal.timeout(8000),
});
```

- [ ] **Step 4: Run focused tests and deploy the function**

Run: `npm test -- supabase/functions/inspiration-search/sanitize.test.ts && npx supabase functions deploy inspiration-search --project-ref saehyidiktwlbwnhbaxi`

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/inspiration-search package.json package-lock.json
git commit -m "feat: add Tavily inspiration search"
```

### Task 4: Configure and deploy all runtime functions

**Files:**
- No committed secret files.

**Interfaces:**
- Server Secrets: `AMAP_WEB_SERVICE_KEY`, `TAVILY_API_KEY`, `DEEPSEEK_API_KEY`, `SEARCH_PROVIDER=tavily`, `LLM_PROVIDER=deepseek`, `DEEPSEEK_MODEL=deepseek-chat`.
- Deployed functions: `amap-proxy`, `places-search`, `inspiration-search`, `llm-proxy`.

- [ ] **Step 1: Validate the local API-key labels without printing values**

Run a local parser that reports only whether each required key is non-empty.

- [ ] **Step 2: Set Edge Function Secrets from the local key file**

Run a local Node process that reads `apikey.txt` and invokes `npx supabase secrets set --project-ref saehyidiktwlbwnhbaxi` without logging any value.

- [ ] **Step 3: Deploy each function**

```bash
npx supabase functions deploy amap-proxy --project-ref saehyidiktwlbwnhbaxi
npx supabase functions deploy places-search --project-ref saehyidiktwlbwnhbaxi
npx supabase functions deploy inspiration-search --project-ref saehyidiktwlbwnhbaxi
npx supabase functions deploy llm-proxy --project-ref saehyidiktwlbwnhbaxi
```

- [ ] **Step 4: Confirm function inventory lists all four names**

Run: `npx supabase functions list --project-ref saehyidiktwlbwnhbaxi --output json`

### Task 5: Verify the real chain and dependency safety

**Files:**
- Create: `scripts/verify-live-api-chain.mjs`

**Interfaces:**
- Reports safe status/source/count fields only—never keys, prompts, or full third-party content.
- Checks: remote curated count is 98; `amap-proxy` weather; `places-search` for 南锣鼓巷; Tavily inspiration result source; schema-valid DeepSeek guide for 南锣鼓巷.

- [ ] **Step 1: Write a failing local verifier expectation for absent functions**

```js
assert.equal(report.functions.amapProxy.status, 200);
assert.equal(report.catalog.curatedCount, 98);
assert.equal(report.inspiration.source, "tavily");
```

- [ ] **Step 2: Run it before deployment and retain the expected failure output**

Run: `node scripts/verify-live-api-chain.mjs`

- [ ] **Step 3: Implement the verifier using `.env.local` public values and deploy prerequisites**

- [ ] **Step 4: Run full verification**

Run: `npm test && npm run harness && npm run build && npm audit --audit-level=high && node scripts/verify-live-api-chain.mjs`

- [ ] **Step 5: Commit non-secret verifier and report actual pass/fail evidence**

```bash
git add scripts/verify-live-api-chain.mjs
git commit -m "test: verify live Beijing API chain"
```
