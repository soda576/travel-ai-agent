# SerpAPI 搜索与首页意图路由 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让首页自然语言输入能可靠地进入预填的北京行程工作台，并使公开攻略灵感检索以 SerpAPI 为主、Tavily 为兜底。

**Architecture:** 浏览器先用精选地点名称和简单规则快速解析输入；只有复杂或无地点命中的输入才调用 `llm-proxy` 的 `planning-intent` action。工作台只消费结构化、一次性会话草稿，并继续通过现有 POI 服务核验地点。`inspiration-search` 在 Supabase Edge Function 内请求 SerpAPI，低于三个合格结果或失败时请求 Tavily，并统一清洗、去重和标注来源。

**Tech Stack:** React 19、TypeScript、Vite、Vitest、Supabase Edge Functions、DeepSeek-compatible API、SerpAPI、Tavily。

## Global Constraints

- 私密 Key 只可存放在 Supabase Edge Function Secrets；不得进入 `VITE_` 变量、源码、localStorage、文档、构建产物或日志。
- 只保存并展示公开搜索结果的标题、HTTP(S) 链接、域名和受限摘要；不得抓取或保存第三方全文、图片或小红书内容。
- LLM 只能输出受校验的意图字段；地点必须经现有精选/高德/OSM POI 分层核验，LLM 不可生成地点 ID、路线、票价或营业时间。
- 外部服务必须有超时、错误处理和可解释降级；每个真实结果必须带 `serpapi`、`tavily` 或 `fallback` 来源。
- 仅部署至 Supabase project ref `saehyidiktwlbwnhbaxi`；不提交 `apikey.txt` 或 `.env.local`。
- 完成前运行 `npm test`、`npm run harness`、`npm run build` 和 `npm audit --audit-level=high`。

---

### Task 1: 建立可校验的意图解析边界

**Files:**
- Create: `supabase/functions/llm-proxy/intent.ts`
- Create: `supabase/functions/llm-proxy/intent.test.ts`
- Modify: `supabase/functions/llm-proxy/index.ts`

**Interfaces:**
- Produces `PlanningIntent` with `destinationQuery`, `cityId`, `companion`, `budgetLevel`, `preferences`, `missingFields`, and `confidence`.
- Exports `validatePlanningIntent(value, cityId): PlanningIntent` and `planningIntentSchemaInstruction` from `intent.ts`.
- Extends request `action` with `planning-intent`; invalid model data returns a rule-compatible fallback response instead of an unsafe plan.

- [ ] **Step 1: Write failing validation tests**

```ts
import { expect, it } from "vitest";
import { validatePlanningIntent } from "./intent";

it("keeps only supported planning fields and city", () => {
  expect(validatePlanningIntent({
    destinationQuery: "南锣鼓巷",
    cityId: "shanghai",
    companion: "两个人",
    budgetLevel: "200 元",
    preferences: ["拍照", "拍照", "未知标签"],
    missingFields: ["date", "unknown"],
    confidence: 3,
  }, "beijing")).toEqual({
    destinationQuery: "南锣鼓巷",
    cityId: "beijing",
    companion: "朋友",
    budgetLevel: "100to300",
    preferences: ["拍照"],
    missingFields: ["date"],
    confidence: 1,
  });
});

it("rejects an intent without a usable destination query", () => {
  expect(() => validatePlanningIntent({ destinationQuery: "" }, "beijing")).toThrow("destinationQuery");
});
```

- [ ] **Step 2: Run the focused test and verify RED**

Run: `npm test -- supabase/functions/llm-proxy/intent.test.ts`

Expected: FAIL because `intent.ts` does not exist.

- [ ] **Step 3: Implement the pure intent schema module**

```ts
export type PlanningIntent = {
  destinationQuery: string;
  cityId: string;
  companion?: "一个人" | "情侣" | "朋友" | "家人" | "亲子";
  budgetLevel?: "any" | "free" | "under100" | "100to300" | "over300";
  preferences: string[];
  missingFields: Array<"date" | "companion" | "budgetLevel">;
  confidence: number;
};

export const validatePlanningIntent = (value: unknown, cityId: string): PlanningIntent => {
  const record = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const destinationQuery = String(record.destinationQuery ?? "").trim().slice(0, 80);
  if (!destinationQuery) throw new Error("destinationQuery is required");
  const companion = companionValues.includes(record.companion as string) ? record.companion as PlanningIntent["companion"] : undefined;
  const budgetLevel = budgetValues.includes(record.budgetLevel as string) ? record.budgetLevel as PlanningIntent["budgetLevel"] : undefined;
  return { destinationQuery, cityId, companion, budgetLevel, preferences: supportedPreferences(record.preferences), missingFields: supportedMissingFields(record.missingFields), confidence: clamp(record.confidence) };
};
```

- [ ] **Step 4: Add `planning-intent` to the Edge Function**

Extend `Action`, select an intent-specific JSON schema instruction, validate the parsed output with `validatePlanningIntent`, and return `{ schemaVersion: "planning-intent.v1", result }`. Preserve the existing guide path unchanged. On an invalid model response return HTTP 200 with `{ fallback: true, result: ruleIntent }`, where `ruleIntent` uses the submitted text as `destinationQuery`, an empty `preferences` list, and `missingFields: ["companion", "budgetLevel"]`.

- [ ] **Step 5: Run focused tests and commit**

Run: `npm test -- supabase/functions/llm-proxy/intent.test.ts`

```bash
git add supabase/functions/llm-proxy/intent.ts supabase/functions/llm-proxy/intent.test.ts supabase/functions/llm-proxy/index.ts
git commit -m "feat: add structured planning intent proxy"
```

### Task 2: 新增 SerpAPI 主搜索及 Tavily 兜底

**Files:**
- Modify: `supabase/functions/inspiration-search/provider.ts`
- Modify: `supabase/functions/inspiration-search/provider.test.ts`
- Modify: `supabase/functions/inspiration-search/sanitize.ts`
- Modify: `supabase/functions/inspiration-search/sanitize.test.ts`
- Modify: `supabase/functions/inspiration-search/index.ts`

**Interfaces:**
- Exports `buildSerpApiSearchUrl(query, apiKey)`, `sanitizeSearchResults(results, placeName?)`, and `dedupeArticles(articles)`.
- Returns `source: "serpapi"` when SerpAPI yields at least three valid articles; otherwise tries Tavily and returns `source: "tavily"` when it yields a result; if neither yields results returns `source: "fallback"` with a provider-specific fallback reason.
- Uses Secrets `SERPAPI_API_KEY` and `TAVILY_API_KEY`; no key is returned in an HTTP response.

- [ ] **Step 1: Write failing provider and sanitization tests**

```ts
import { expect, it } from "vitest";
import { buildSerpApiSearchUrl } from "./provider";
import { dedupeArticles, sanitizeSearchResults } from "./sanitize";

it("builds a Chinese Google SerpAPI request with the server-side key", () => {
  const url = new URL(buildSerpApiSearchUrl("北京 南锣鼓巷 攻略", "secret"));
  expect(url.origin).toBe("https://serpapi.com");
  expect(url.searchParams.get("api_key")).toBe("secret");
  expect(url.searchParams.get("engine")).toBe("google");
  expect(url.searchParams.get("gl")).toBe("cn");
  expect(url.searchParams.get("hl")).toBe("zh-cn");
});

it("keeps only safe, unique search articles", () => {
  const articles = sanitizeSearchResults([
    { title: "南锣鼓巷攻略", link: "https://example.com/a", snippet: "路线" },
    { title: "重复", link: "https://example.com/a", snippet: "重复" },
    { title: "unsafe", link: "javascript:alert(1)", snippet: "x" },
  ]);
  expect(dedupeArticles(articles)).toHaveLength(1);
});
```

- [ ] **Step 2: Run focused tests and verify RED**

Run: `npm test -- supabase/functions/inspiration-search/provider.test.ts supabase/functions/inspiration-search/sanitize.test.ts`

Expected: FAIL because SerpAPI helpers and unified sanitizer do not exist.

- [ ] **Step 3: Implement minimal provider helpers and response normalization**

```ts
export const buildSerpApiSearchUrl = (query: string, apiKey: string) => {
  const url = new URL("https://serpapi.com/search.json");
  url.search = new URLSearchParams({ engine: "google", q: query, gl: "cn", hl: "zh-cn", num: "5", api_key: apiKey }).toString();
  return url.toString();
};

export const sanitizeSearchResults = (results: unknown, placeName?: string) => {
  if (!Array.isArray(results)) return [];
  return results.flatMap((item, index) => {
    const row = item && typeof item === "object" ? item as Record<string, unknown> : {};
    const sourceUrl = String(row.link ?? row.url ?? "");
    if (!/^https?:\/\//.test(sourceUrl)) return [];
    const title = String(row.title ?? placeName ?? "公开攻略").trim().slice(0, 160);
    const summary = String(row.snippet ?? row.content ?? "").trim().slice(0, 500);
    return title ? [{ id: `search-${index}-${sourceUrl}`, title, sourceUrl, summary }] : [];
  });
};
```

- [ ] **Step 4: Implement provider order in `inspiration-search`**

Request SerpAPI with an 8-second timeout when `SERPAPI_API_KEY` exists. If it produces fewer than three unique safe cards, request Tavily with its existing bounded payload and merge/dedupe its cards. Do not fetch raw content or images. Return the primary source used plus a fallback reason only when no cards are available.

- [ ] **Step 5: Run focused tests and commit**

Run: `npm test -- supabase/functions/inspiration-search/provider.test.ts supabase/functions/inspiration-search/sanitize.test.ts`

```bash
git add supabase/functions/inspiration-search/provider.ts supabase/functions/inspiration-search/provider.test.ts supabase/functions/inspiration-search/sanitize.ts supabase/functions/inspiration-search/sanitize.test.ts supabase/functions/inspiration-search/index.ts
git commit -m "feat: add SerpAPI inspiration search fallback"
```

### Task 3: 将首页输入接入快速解析和意图草稿

**Files:**
- Create: `src/services/planningIntentService.ts`
- Create: `src/services/planningIntentService.test.ts`
- Modify: `src/components/planning/PlanningComposer.tsx`
- Modify: `src/pages/PlannerPage.tsx`
- Modify: `src/services/recommendationService.ts`
- Modify: `src/services/aiService.ts`

**Interfaces:**
- `planningIntentService.resolve(input, cityId): Promise<PlanningIntent>` first detects contained curated place names and simple companion/budget/preference phrases, then calls `/llm-proxy` with `action: "planning-intent"` only when no reliable destination is found.
- `planningIntentService.savePending(intent)` and `consumePending()` store only structured intent in `sessionStorage` under `travel.pendingPlanningIntent`.
- `PlanningComposer` calls `resolve` before navigation and displays a disabled send state while resolving.
- `PlannerPage` consumes a pending intent exactly once and pre-fills `destination`, `companion`, `budgetLevel`, and selectable preference chips; missing fields render a non-blocking clarification message. The selected fields are included in the LLM guide context.

- [ ] **Step 1: Write failing client service tests**

```ts
import { expect, it } from "vitest";
import { planningIntentService } from "./planningIntentService";

it("extracts a curated place from a natural-language input without an LLM call", async () => {
  await expect(planningIntentService.resolve("我想去南锣鼓巷拍照", "beijing")).resolves.toMatchObject({
    destinationQuery: "南锣鼓巷",
    preferences: ["拍照"],
  });
});

it("stores and consumes a structured intent only once", () => {
  planningIntentService.savePending({ destinationQuery: "南锣鼓巷", cityId: "beijing", preferences: [], missingFields: [], confidence: 1 });
  expect(planningIntentService.consumePending()).toMatchObject({ destinationQuery: "南锣鼓巷" });
  expect(planningIntentService.consumePending()).toBeUndefined();
});
```

- [ ] **Step 2: Run focused tests and verify RED**

Run: `npm test -- src/services/planningIntentService.test.ts`

Expected: FAIL because the service does not exist.

- [ ] **Step 3: Implement the service with local-first semantics**

```ts
const localIntent = (input: string, cityId: string): PlanningIntent | undefined => {
  const place = placeService.listPlaces(cityId).find((item) => input.includes(item.name));
  if (!place) return undefined;
  return {
    destinationQuery: place.name,
    cityId,
    companion: input.includes("情侣") ? "情侣" : input.includes("一个人") ? "一个人" : input.includes("亲子") ? "亲子" : input.includes("家人") ? "家人" : input.includes("朋友") || input.includes("两个人") ? "朋友" : undefined,
    budgetLevel: /免费|不花钱/.test(input) ? "free" : /300元以上|三百以上/.test(input) ? "over300" : /(?:100|一百)元?内/.test(input) ? "under100" : /(?:200|两百|300|三百)元?/.test(input) ? "100to300" : undefined,
    preferences: ["拍照", "吃喝", "小众", "轻松", "省钱", "雨天备用", "避开人多"].filter((tag) => input.includes(tag) || (tag === "雨天备用" && input.includes("雨天"))),
    missingFields: [input.includes("一个人") || input.includes("情侣") || input.includes("朋友") || input.includes("家人") || input.includes("亲子") || input.includes("两个人") ? undefined : "companion", /免费|不花钱|(?:100|一百|200|两百|300|三百)元?/.test(input) ? undefined : "budgetLevel"].filter(Boolean) as Array<"companion" | "budgetLevel">,
    confidence: 1,
  };
};
```

For no local match, call the existing public API base with `supabaseFunctionHeaders`; if the response is absent or invalid, return the safe rule fallback. Never persist the original raw sentence.

- [ ] **Step 4: Wire the composer and planner UI**

Make `submit` asynchronous, save the resolved intent before navigating to `/planner?destination=<normalized>`, and prevent double-submit while resolving. In `PlannerPage`, call `consumePending()` in the search-param effect, apply supported select values, and display `请补充：日期 / 同行人 / 预算` only for the returned `missingFields`. Replace static preference spans with keyboard-accessible toggle buttons that use `aria-pressed`. Change `recommendationService.buildGuide` and `aiService.generateGuide` to accept `{ companion, budgetLevel, preferences }` and pass these values into the existing `userPreferences` LLM object. Keep manual edits and the existing generate button behavior intact.

- [ ] **Step 5: Run focused tests and commit**

Run: `npm test -- src/services/planningIntentService.test.ts`

```bash
git add src/services/planningIntentService.ts src/services/planningIntentService.test.ts src/components/planning/PlanningComposer.tsx src/pages/PlannerPage.tsx
git commit -m "feat: route homepage input through planning intent"
```

### Task 4: 配置 Secrets、部署并验证真实链路

**Files:**
- Modify: `scripts/verify-live-api-chain.mjs`
- Modify: `scripts/verify-live-api-chain.test.mjs`
- No committed secret files.

**Interfaces:**
- Reads only local public Supabase settings from `.env.local` and reports status/source/count fields.
- Verifies `inspiration-search` reports `serpapi` or `tavily`, and `llm-proxy` returns schema-valid `planning-intent.v1` for “我想去南锣鼓巷”。
- Required Edge Secrets: `SERPAPI_API_KEY`, `TAVILY_API_KEY`, `DEEPSEEK_API_KEY`, and `LLM_PROVIDER=deepseek`.

- [ ] **Step 1: Write failing verifier assertions**

```js
assert.ok(["serpapi", "tavily"].includes(report.inspiration.source));
assert.equal(report.intent.schemaVersion, "planning-intent.v1");
assert.equal(report.intent.destinationQuery, "南锣鼓巷");
```

- [ ] **Step 2: Run the verifier test and verify RED**

Run: `node --test scripts/verify-live-api-chain.test.mjs`

Expected: FAIL because the report does not include inspiration provider fallback or planning intent.

- [ ] **Step 3: Update the safe verifier and set runtime secret**

Extend the verifier with a POST to `llm-proxy` using `action: "planning-intent"`; record only schema version, normalized destination and source. Use a local, non-logging parser to load the existing SerpAPI value from `apikey.txt` and set `SERPAPI_API_KEY` through `npx supabase secrets set --project-ref saehyidiktwlbwnhbaxi`; do not print the value.

- [ ] **Step 4: Deploy changed functions and run real checks**

```bash
npx supabase functions deploy inspiration-search --project-ref saehyidiktwlbwnhbaxi
npx supabase functions deploy llm-proxy --project-ref saehyidiktwlbwnhbaxi
TRAVEL_ENV_FILE=/Users/soda/Code/travel/.env.local npm run verify:live
```

- [ ] **Step 5: Run full verification and commit**

Run: `npm test && npm run harness && npm run build && npm audit --audit-level=high`

```bash
git add scripts/verify-live-api-chain.mjs scripts/verify-live-api-chain.test.mjs
git commit -m "test: verify live search and planning intent"
```
