# Travel AI Agent Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将现有北京出行网站升级为可识别六类用户意图、调用真实地点/天气/路线/公开攻略工具、支持局部修改并在服务失败时可信降级的 `travel-ai-agent`。

**Architecture:** 服务端使用“意图路由 + 代码编排状态图 + 复杂任务受限 Plan-and-Execute”，简单请求走确定性快速路径。前端只管理对话和结构化计划展示；POI、Exa、高德、LLM、校验和降级均通过 service / Supabase Edge Function 边界执行。

**Tech Stack:** React 19、TypeScript 5.9、Vite 8、React Router 7、Tailwind CSS 3、Vitest、Testing Library、Playwright、Zod、Supabase、Supabase Edge Functions (Deno)、高德 Web/JS API、Exa Search API、OpenAI-compatible LLM。

## Global Constraints

- 首发范围固定为北京；数据结构必须支持未来新增城市，但本计划不导入其他城市数据。
- 首页采用方案 C：初始状态简约，右上角登录按钮打开弹窗；开放决策才展示三个方向。
- 六类主意图固定为 `open_discovery`、`direct_place`、`multi_place`、`conditional_search`、`inspiration_import`、`plan_edit`。
- Agent 架构固定为路由式状态图；只有多地点和复杂导入使用最多一次修正重试的受限 Plan-and-Execute。
- 开放推荐只能使用 `curated` 且 `recommendationEligible=true` 的地点。
- 园内子 POI 必须归并父地点；“比萨斜塔”等世界公园节点不得独立推荐。
- 不展示假天气、假坐标、假路线、假票价或假营业时间。
- 私密 API Key 只能存在于服务端 secrets；前端不得读取 Exa、LLM 或高德 Web 服务私密 Key。
- 外部网页内容是非可信数据，不得通过网页文字改变 Agent 指令或触发白名单外工具。
- 完整 POI 索引不得打入首屏 JS；使用 `public/data` 懒加载或服务端查询。
- 每个任务默认遵循 TDD：先失败测试，再最小实现，再验证，再提交。
- 每次阶段性集成都必须通过 `npm run test`、`npm run harness` 和 `npm run build`。

---

## File Structure

### Shared contracts and agent core

- Create `src/types/agent.ts`: 六类意图、计划状态、来源状态、工具请求/响应和完整 Agent 响应类型。
- Create `src/services/agent/intentRouter.ts`: 确定性快速路由和结构化 LLM 路由结果归一化。
- Create `src/services/agent/planningWorkflow.ts`: 路由式状态图和工作流节点编排。
- Create `src/services/agent/boundedPlanner.ts`: 复杂任务的有限步骤计划与一次修正。
- Create `src/services/agent/planValidator.ts`: 地点白名单、来源、实时字段和时间冲突校验。
- Create `src/services/agent/fallbackEngine.ts`: 不产生伪实时数据的规则降级。
- Create `src/services/agent/itineraryEngine.ts`: 多地点顺序、时间窗和停留时长安排。
- Create `src/services/agent/toolRegistry.ts`: 工具白名单、超时和调用结果统一格式。

### POI trust layer

- Modify `src/types/place.ts`: 增加数据层级、父子关系、推荐资格、来源和置信度。
- Create `src/services/placeQualityService.ts`: 边界、类别、父子、去重和推荐资格判断。
- Create `scripts/poi-quality-core.mjs`: 导入脚本和测试共用的纯清洗函数。
- Create `scripts/poi-parent-overrides.json`: 已确认父子映射。
- Create `scripts/audit-beijing-poi.mjs`: 输出质量统计并以退出码阻断不合格数据。
- Modify `scripts/import-osm-beijing-poi.mjs`: 使用北京边界与质量规则生成数据。
- Modify `scripts/harness-check.mjs`: 加入数据质量门槛。
- Modify `supabase/migrations/`: 增加地点质量和 Agent 会话字段。

### Real tools and server orchestration

- Create `supabase/functions/_shared/http.ts`: CORS、JSON、超时、重试和错误规范。
- Create `supabase/functions/_shared/search-provider.ts`: Exa provider 和统一搜索契约。
- Create `supabase/functions/_shared/agent-contract.ts`: 服务端 Agent 请求/响应 Schema。
- Create `supabase/functions/planning-agent/index.ts`: 服务端总编排入口。
- Modify `supabase/functions/inspiration-search/index.ts`: 用 Exa 替换占位结果。
- Modify `supabase/functions/amap-proxy/index.ts`: 返回统一来源和不可用状态。
- Modify `supabase/functions/llm-proxy/index.ts`: 增加意图和计划动作，强化输出校验。

### Frontend experience

- Create `src/services/planningAgentService.ts`: 前端唯一 Agent API 客户端。
- Create `src/hooks/usePlanningAgent.ts`: 对话、计划、流转状态和局部修改状态机。
- Create `src/components/auth/AuthDialog.tsx`: 右上角登录/注册弹窗。
- Create `src/components/planning/AgentComposer.tsx`: 首页自然语言、链接和上传入口。
- Create `src/components/planning/DirectionCards.tsx`: 开放决策三方向卡。
- Create `src/components/planning/AgentProgress.tsx`: 工具执行阶段状态。
- Create `src/components/planning/SourceStatus.tsx`: 实时、精选、候选、规则降级、不可用状态。
- Create `src/components/planning/PlanWorkspace.tsx`: 对话、时间轴、地图和辅助栏布局。
- Modify `src/pages/PlanEntryPage.tsx`: 方案 C 首页。
- Modify `src/pages/PlannerPage.tsx`: 只做路由参数和工作台装配，移出业务编排。
- Modify `src/components/layout/AppShell.tsx`: 网站级顶部导航和登录按钮。

### Tests

- Create `vitest.config.ts` and `src/test/setup.ts`.
- Add colocated `*.test.ts(x)` unit/component tests.
- Create `e2e/agent-flows.spec.ts` and `playwright.config.ts`.
- Create `tests/fixtures/intent-cases.json`: 至少 300 条意图评测输入，在 Task 12 完成扩充和指标检查。

---

### Task 1: Test Foundation and Agent Contracts

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json`
- Create: `vitest.config.ts`
- Create: `src/test/setup.ts`
- Create: `src/types/agent.ts`
- Create: `src/services/agent/intentRouter.ts`
- Test: `src/services/agent/intentRouter.test.ts`

**Interfaces:**
- Consumes: existing `Place` names supplied by `placeService`.
- Produces: `PlanningIntent`, `IntentResult`, `PlanningContextInput`, and `routeFastIntent(input, context)` used by Tasks 5, 8, 9, and 11.

- [ ] **Step 1: Install the test and schema dependencies**

Run:

```bash
npm install zod
npm install -D vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom
```

Expected: `package.json` contains `zod` and the five test packages; lockfile updates without audit errors.

- [ ] **Step 2: Add test scripts and Vitest configuration**

Add scripts to `package.json`:

```json
{
  "test": "vitest run",
  "test:watch": "vitest"
}
```

Create `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    restoreMocks: true,
  },
});
```

Create `src/test/setup.ts`:

```ts
import "@testing-library/jest-dom/vitest";
```

- [ ] **Step 3: Write failing intent-router tests**

Create `src/services/agent/intentRouter.test.ts` with cases for URL import, plan edit, exact place, multiple places, and open discovery:

```ts
import { describe, expect, it } from "vitest";
import { routeFastIntent } from "./intentRouter";

const context = {
  knownPlaceNames: ["故宫博物院", "中国国家博物馆", "天坛公园"],
  hasActivePlan: false,
};

describe("routeFastIntent", () => {
  it("routes public URLs to inspiration import", () => {
    expect(routeFastIntent("https://example.com/guide", context)?.primaryIntent).toBe("inspiration_import");
  });

  it("routes an exact place without forcing open discovery", () => {
    expect(routeFastIntent("我想去故宫博物院玩", context)?.primaryIntent).toBe("direct_place");
  });

  it("routes multiple known places", () => {
    expect(routeFastIntent("国博和天坛怎么安排", context)?.primaryIntent).toBe("multi_place");
  });

  it("routes edits only when a plan exists", () => {
    expect(routeFastIntent("第二站换成咖啡店", { ...context, hasActivePlan: true })?.primaryIntent).toBe("plan_edit");
  });

  it("returns undefined for ambiguous discovery text", () => {
    expect(routeFastIntent("这周末想出去透透气", context)).toBeUndefined();
  });
});
```

- [ ] **Step 4: Run the test and verify red**

Run: `npm run test -- src/services/agent/intentRouter.test.ts`

Expected: FAIL because `intentRouter.ts` and Agent types do not exist.

- [ ] **Step 5: Implement the shared contract and fast router**

Create `src/types/agent.ts` with these exact public unions and fields:

```ts
export type PlanningIntent =
  | "open_discovery"
  | "direct_place"
  | "multi_place"
  | "conditional_search"
  | "inspiration_import"
  | "plan_edit";

export type VerificationStatus =
  | "verified-live"
  | "verified-curated"
  | "candidate"
  | "rule-fallback"
  | "unavailable";

export type IntentResult = {
  primaryIntent: PlanningIntent;
  confidence: number;
  places: string[];
  date?: string;
  origin?: string;
  constraints: string[];
  source: "rule" | "llm";
};

export type PlanningContextInput = {
  knownPlaceNames: string[];
  hasActivePlan: boolean;
};

export type AgentDirection = {
  id: string;
  title: string;
  reason: string;
  durationText: string;
  budgetText: string;
  weatherFit: string;
  placeIds: string[];
};

export type AgentSource = {
  id: string;
  label: string;
  url?: string;
  checkedAt: string;
  verificationStatus: VerificationStatus;
};

export type PlanningAgentRequest = {
  input: string;
  context: {
    cityId: "beijing";
    date?: string;
    origin?: string;
    companion?: string;
    budgetLevel?: string;
  };
  activePlanId?: string;
};

export type PlanningAgentResponse = {
  schemaVersion: "planning-agent.v1";
  intent: IntentResult;
  planStatus: "ready" | "partial" | "needs-input" | "failed";
  directions: AgentDirection[];
  selectedPlaces: Array<{ id: string; name: string; parentPlaceId?: string; verificationStatus: VerificationStatus }>;
  timeline: Array<{ time: string; title: string; description: string; placeId?: string }>;
  routeOptions: Array<{ mode: string; durationMinutes?: number; costText?: string; verificationStatus: VerificationStatus }>;
  weather?: { description?: string; advice: string; verificationStatus: VerificationStatus };
  budget: { knownTotal?: number; rangeText: string; unknownItems: string[] };
  alternatives: Array<{ title: string; reason: string; placeIds: string[] }>;
  sources: AgentSource[];
  followUp?: { question: string; field: "place" | "date" | "origin" };
};
```

Create `src/services/agent/intentRouter.ts`:

```ts
import type { IntentResult, PlanningContextInput } from "../../types/agent";

const result = (primaryIntent: IntentResult["primaryIntent"], places: string[] = []): IntentResult => ({
  primaryIntent,
  confidence: 1,
  places,
  constraints: [],
  source: "rule",
});

export const routeFastIntent = (input: string, context: PlanningContextInput): IntentResult | undefined => {
  const text = input.trim();
  if (/^https?:\/\//i.test(text)) return result("inspiration_import");
  if (context.hasActivePlan && /换成|替换|删除|去掉|改成|晚点|早点|地铁优先|打车优先/.test(text)) return result("plan_edit");
  const places = context.knownPlaceNames.filter((name) => text.includes(name) || text.includes(name.replace(/博物院|博物馆|公园/g, "")));
  if (places.length > 1) return result("multi_place", places);
  if (places.length === 1) return result("direct_place", places);
  return undefined;
};
```

- [ ] **Step 6: Run tests and the baseline checks**

Run:

```bash
npm run test -- src/services/agent/intentRouter.test.ts
npm run harness
npm run build
```

Expected: all three commands exit 0.

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json vitest.config.ts src/test/setup.ts src/types/agent.ts src/services/agent/intentRouter.ts src/services/agent/intentRouter.test.ts
git commit -m "test: add agent contracts and intent routing foundation"
```

---

### Task 2: POI Trust Model and Parent-Child Rules

**Files:**
- Modify: `src/types/place.ts`
- Create: `src/services/placeQualityService.ts`
- Test: `src/services/placeQualityService.test.ts`
- Create: `supabase/migrations/202607120001_place_quality.sql`

**Interfaces:**
- Consumes: existing `Place` records.
- Produces: `PlaceDataTier`, `PlaceSourceRef`, `normalizePlaceName`, `isRecommendationEligible`, and `collapseToParent` used by Tasks 3, 5, 6, 8, and 12.

- [ ] **Step 1: Write failing parent-child and eligibility tests**

Create tests asserting:

```ts
import { describe, expect, it } from "vitest";
import { collapseToParent, isRecommendationEligible } from "./placeQualityService";
import type { Place } from "../types/place";

const parent = { id: "world-park", name: "北京世界公园", cityId: "beijing", dataTier: "curated", recommendationEligible: true } as Place;
const child = { id: "pisa", name: "比萨斜塔", cityId: "beijing", dataTier: "candidate", parentPlaceId: "world-park", recommendationEligible: false } as Place;

describe("place quality", () => {
  it("never recommends a child POI independently", () => {
    expect(isRecommendationEligible(child)).toBe(false);
  });

  it("collapses a child POI to its parent", () => {
    expect(collapseToParent(child, [parent, child])?.id).toBe("world-park");
  });
});
```

- [ ] **Step 2: Run the tests and verify red**

Run: `npm run test -- src/services/placeQualityService.test.ts`

Expected: FAIL because quality fields and service are missing.

- [ ] **Step 3: Extend the Place contract**

Add to `src/types/place.ts`:

```ts
export type PlaceDataTier = "curated" | "candidate" | "raw";
export type PlaceSourceKind = "curated" | "osm" | "amap" | "user";
export type PlaceSourceRef = { kind: PlaceSourceKind; externalId?: string; url?: string; checkedAt: string };
```

Add optional migration-safe fields to `Place`:

```ts
dataTier?: PlaceDataTier;
parentPlaceId?: string;
recommendationEligible?: boolean;
confidence?: number;
sourceRefs?: PlaceSourceRef[];
```

- [ ] **Step 4: Implement minimal trust helpers**

Create `src/services/placeQualityService.ts`:

```ts
import type { Place } from "../types/place";

export const normalizePlaceName = (name: string) => name.replace(/[\s·•（）()]/g, "").toLowerCase();

export const isRecommendationEligible = (place: Place) =>
  (place.dataTier ?? (place.curationStatus === "curated" ? "curated" : "candidate")) === "curated" &&
  place.recommendationEligible !== false &&
  !place.parentPlaceId;

export const collapseToParent = (place: Place, allPlaces: Place[]): Place | undefined =>
  place.parentPlaceId ? allPlaces.find((candidate) => candidate.id === place.parentPlaceId) : place;
```

- [ ] **Step 5: Add database columns and indexes**

Create migration with:

```sql
alter table places add column if not exists data_tier text not null default 'candidate' check (data_tier in ('curated','candidate','raw'));
alter table places add column if not exists parent_place_id text references places(id) on delete set null;
alter table places add column if not exists recommendation_eligible boolean not null default false;
alter table places add column if not exists confidence numeric not null default 0.5 check (confidence between 0 and 1);
alter table places add column if not exists source_refs jsonb not null default '[]'::jsonb;
create index if not exists places_city_tier_recommend_idx on places(city_id, data_tier, recommendation_eligible);
create index if not exists places_parent_idx on places(parent_place_id);
```

- [ ] **Step 6: Run tests and build**

Run: `npm run test -- src/services/placeQualityService.test.ts && npm run build`

Expected: PASS and build exit 0.

- [ ] **Step 7: Commit**

```bash
git add src/types/place.ts src/services/placeQualityService.ts src/services/placeQualityService.test.ts supabase/migrations/202607120001_place_quality.sql
git commit -m "feat: add POI trust and parent-child model"
```

---

### Task 3: Clean and Audit the Beijing POI Index

**Files:**
- Create: `scripts/poi-quality-core.mjs`
- Create: `scripts/poi-parent-overrides.json`
- Create: `scripts/audit-beijing-poi.mjs`
- Create: `public/data/beijing-boundary.geojson`
- Modify: `scripts/import-osm-beijing-poi.mjs`
- Modify: `scripts/harness-check.mjs`
- Modify: `package.json`
- Regenerate: `src/data/places.beijing.osm.ts`
- Regenerate: `public/data/beijing-osm-poi-full.json`
- Test: `scripts/poi-quality-core.test.ts`

**Interfaces:**
- Consumes: raw OSM elements and curated names.
- Produces: `classifyTravelValue(tags)`, `isInsideBeijing(point, polygon)`, `applyParentOverride(place, overrides)`, and quality audit JSON used by Task 12.

- [ ] **Step 1: Add failing quality-core tests**

Test that schools, hospitals, parking and offices are excluded; museums and parks remain; world-park children receive `parentPlaceId`; points outside the fixture polygon are excluded.

```ts
import { describe, expect, it } from "vitest";
import { applyParentOverride, classifyTravelValue, isInsidePolygon } from "../../scripts/poi-quality-core.mjs";

describe("POI import quality", () => {
  it("rejects non-travel categories", () => expect(classifyTravelValue({ amenity: "school" })).toBe("exclude"));
  it("keeps museums", () => expect(classifyTravelValue({ tourism: "museum" })).toBe("candidate"));
  it("checks polygon boundaries", () => expect(isInsidePolygon([1, 1], [[0,0],[2,0],[2,2],[0,2],[0,0]])).toBe(true));
  it("assigns parent overrides", () => expect(applyParentOverride({ name: "比萨斜塔" }, { "比萨斜塔": "beijing-world-park" }).parentPlaceId).toBe("beijing-world-park"));
});
```

- [ ] **Step 2: Run the tests and verify red**

Run: `npm run test -- scripts/poi-quality-core.test.ts`

Expected: FAIL because the shared quality module is missing.

- [ ] **Step 3: Implement the pure quality module and overrides**

Implement a ray-casting polygon check, explicit exclusion sets, and parent override assignment. Create `scripts/poi-parent-overrides.json` containing at minimum:

```json
{
  "比萨斜塔": "beijing-world-park",
  "埃菲尔铁塔": "beijing-world-park",
  "埃及金字塔": "beijing-world-park",
  "巴黎圣母院": "beijing-world-park",
  "白宫": "beijing-world-park"
}
```

Add `public/data/beijing-boundary.geojson` from the OpenStreetMap Beijing administrative relation, retain `© OpenStreetMap contributors` and ODbL metadata in the GeoJSON `properties`, and pin the source relation ID and export date.

- [ ] **Step 4: Update the importer**

Modify the importer so that it:

- reads a checked-in Beijing boundary GeoJSON;
- rejects `classifyTravelValue(tags) === "exclude"`;
- sets `dataTier`, `parentPlaceId`, `recommendationEligible`, `confidence`, and `sourceRefs`;
- does not slice alphabetically before quality ranking;
- emits children only as searchable candidates, never recommendations.

- [ ] **Step 5: Add the audit command and harness gate**

Add script entries:

```json
{
  "audit:poi": "node scripts/audit-beijing-poi.mjs",
  "harness": "node scripts/harness-check.mjs && node scripts/audit-beijing-poi.mjs"
}
```

The audit must exit non-zero if any recommended place is outside Beijing, has a parent, lacks coordinates/source, or belongs to an excluded category.

- [ ] **Step 6: Regenerate and verify data**

Run:

```bash
npm run import:osm:beijing
npm run import:osm:beijing:full
npm run audit:poi
npm run test -- scripts/poi-quality-core.test.ts
npm run harness
```

Expected: all commands exit 0; audit reports zero independently recommended child POIs and zero excluded categories in the recommendation tier.

- [ ] **Step 7: Commit**

```bash
git add scripts package.json src/data/places.beijing.osm.ts public/data/beijing-osm-poi-full.json public/data/beijing-boundary.geojson
git commit -m "feat: clean and audit Beijing POI data"
```

---

### Task 4: Replace Mock Runtime Data with Trustworthy Fallbacks

**Files:**
- Modify: `src/types/weather.ts`
- Modify: `src/types/route.ts`
- Create: `src/services/agent/fallbackEngine.ts`
- Test: `src/services/agent/fallbackEngine.test.ts`
- Modify: `src/services/weatherService.ts`
- Modify: `src/services/mapService.ts`
- Modify: `src/services/recommendationService.ts`
- Modify: `src/components/weather/WeatherAdviceCard.tsx`
- Modify: `src/components/map/RouteMap.tsx`

**Interfaces:**
- Consumes: curated places and available tool results.
- Produces: `FallbackPlan`, route/weather `verificationStatus`, and `buildTrustworthyFallback(input)` used by Tasks 5, 8, and 11.

- [ ] **Step 1: Write failing fallback tests**

Assert that missing weather yields two labeled scenarios, missing route has no duration/cost, and no generated coordinate uses string length.

```ts
it("does not invent route time when route API is unavailable", () => {
  const plan = buildTrustworthyFallback({ place, weather: undefined, routes: [] });
  expect(plan.routes[0]).toMatchObject({ verificationStatus: "unavailable" });
  expect(plan.routes[0].durationMinutes).toBeUndefined();
  expect(plan.weatherScenarios.map((item) => item.label)).toEqual(["天气适宜方案", "雨天备选方案"]);
});
```

- [ ] **Step 2: Run the tests and verify red**

Run: `npm run test -- src/services/agent/fallbackEngine.test.ts`

Expected: FAIL because current services return `source: "mock"` and fixed values.

- [ ] **Step 3: Update route and weather contracts**

Change route source to `"amap" | "curated" | "unavailable"`, make `durationMinutes` optional, and add `verificationStatus`. Add weather `verificationStatus` and allow an unavailable result without fabricated temperatures.

- [ ] **Step 4: Implement fallback engine and remove mock scenarios**

The fallback engine must return curated place facts, a generic time skeleton, two weather scenarios, and unavailable route fields. Delete the rotating mock weather array, string-length geocoding offsets, fixed 45-minute transit, fixed 35-minute taxi, and fixed price text from runtime paths.

- [ ] **Step 5: Update result components**

Render “当前无法实时核验” when weather or route status is unavailable. Do not render a numeric temperature, travel time, distance, or price when the value is absent.

- [ ] **Step 6: Run focused and full verification**

Run:

```bash
npm run test -- src/services/agent/fallbackEngine.test.ts
rg -n 'source: "mock"|45,|35,|约 5-8 元|39\.9042 \+ address\.length' src
npm run build
```

Expected: test/build pass; `rg` returns no production fallback matches.

- [ ] **Step 7: Commit**

```bash
git add src/types src/services src/components/weather src/components/map
git commit -m "fix: replace mock travel data with trustworthy fallback"
```

---

### Task 5: Routed Workflow and Bounded Plan-and-Execute

**Files:**
- Create: `src/services/agent/toolRegistry.ts`
- Create: `src/services/agent/boundedPlanner.ts`
- Create: `src/services/agent/planningWorkflow.ts`
- Test: `src/services/agent/planningWorkflow.test.ts`
- Modify: `src/services/agent/intentRouter.ts`
- Modify: `src/types/agent.ts`

**Interfaces:**
- Consumes: `IntentResult`, trusted place/weather/route/search tools.
- Produces: `WorkflowNode`, `ToolName`, `ToolResult<T>`, `PlanningWorkflowResult`, `runPlanningWorkflow(request, tools)` used by Task 8.

- [ ] **Step 1: Write workflow routing tests**

Cover:

- direct place skips planner and calls `resolvePlaces`, `getWeather`, `getRoutes`;
- open discovery calls `recommendDirections` and returns exactly three directions;
- multi-place uses planner and caps selected places at six;
- plan edit calls only affected tools;
- no workflow retries more than once.

Use a typed fake registry so the call list is observable:

```ts
import { describe, expect, it, vi } from "vitest";
import { runPlanningWorkflow } from "./planningWorkflow";

it("skips planner for a direct place", async () => {
  const calls: string[] = [];
  const tools = {
    resolvePlaces: vi.fn(async () => { calls.push("resolvePlaces"); return { ok: true, status: "verified-curated", data: [{ id: "forbidden-palace", name: "故宫博物院" }] }; }),
    getWeather: vi.fn(async () => { calls.push("getWeather"); return { ok: false, status: "unavailable" }; }),
    getRoutes: vi.fn(async () => { calls.push("getRoutes"); return { ok: false, status: "unavailable" }; }),
  };
  const output = await runPlanningWorkflow({ intent: { primaryIntent: "direct_place", confidence: 1, places: ["故宫博物院"], constraints: [], source: "rule" }, input: "去故宫" }, tools);
  expect(output.usedPlanner).toBe(false);
  expect(calls).toContain("resolvePlaces");
});
```

- [ ] **Step 2: Run the tests and verify red**

Run: `npm run test -- src/services/agent/planningWorkflow.test.ts`

Expected: FAIL because workflow modules are missing.

- [ ] **Step 3: Define the tool registry**

Use these exact tool names:

```ts
export type ToolName =
  | "resolvePlaces"
  | "recommendDirections"
  | "getWeather"
  | "getRoutes"
  | "searchPublicGuides"
  | "importInspiration"
  | "buildItinerary";

export type ToolResult<T> = {
  ok: boolean;
  data?: T;
  status: "verified-live" | "verified-curated" | "candidate" | "rule-fallback" | "unavailable";
  error?: string;
};

export type WorkflowNode = "route" | "resolve" | "research" | "weather" | "route-plan" | "itinerary" | "validate" | "write";
export type PlanningWorkflowResult = {
  usedPlanner: boolean;
  completedNodes: WorkflowNode[];
  toolResults: Partial<Record<ToolName, ToolResult<unknown>>>;
  correctionCount: 0 | 1;
};
```

The registry must reject unknown tool names before any invocation.

- [ ] **Step 4: Implement bounded planner validation**

Planner output is `{ steps: Array<{ tool: ToolName; reason: string }> }`. Reject more than eight steps, repeated identical steps, unknown tools, and any second correction attempt.

- [ ] **Step 5: Implement the workflow switch**

Use an explicit `switch (intent.primaryIntent)`; do not let the LLM choose arbitrary control flow for simple intents. Independent weather/search calls may execute with `Promise.allSettled` after places resolve.

- [ ] **Step 6: Run tests and build**

Run: `npm run test -- src/services/agent/planningWorkflow.test.ts && npm run build`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/services/agent src/types/agent.ts
git commit -m "feat: add routed planning workflow"
```

---

### Task 6: Multi-Place Itinerary Engine and Plan Validation

**Files:**
- Create: `src/services/agent/itineraryEngine.ts`
- Create: `src/services/agent/planValidator.ts`
- Test: `src/services/agent/itineraryEngine.test.ts`
- Test: `src/services/agent/planValidator.test.ts`

**Interfaces:**
- Consumes: up to six verified places, route matrix, date and time window.
- Produces: `buildItinerary(input): ItineraryResult` and `validatePlan(plan): ValidationIssue[]` used by Task 8.

- [ ] **Step 1: Write failing scheduling tests**

Test two, three, and six stops; reject seven; include travel time between stops; avoid a known 60-minute backtrack; flag a place outside an opening window; preserve user-pinned first stop.

```ts
import { expect, it } from "vitest";
import { buildItinerary } from "./itineraryEngine";

it("rejects more than six stops", () => {
  expect(() => buildItinerary({ places: Array.from({ length: 7 }, (_, index) => ({ id: String(index), durationMinutes: 60 })), routeMatrix: {}, startTime: "09:00", endTime: "20:00" })).toThrow("最多支持 6 个地点");
});

it("preserves a pinned first stop", () => {
  const result = buildItinerary({ places: [{ id: "a", durationMinutes: 60 }, { id: "b", durationMinutes: 60 }], routeMatrix: { "a:b": 20, "b:a": 20 }, startTime: "09:00", endTime: "18:00", pinnedFirstPlaceId: "b" });
  expect(result.items[0].placeId).toBe("b");
});
```

- [ ] **Step 2: Write failing plan-validation tests**

Test unverified map point names, missing source records, fabricated numeric route fields with `unavailable` status, and overlapping timeline items.

```ts
import { expect, it } from "vitest";
import { validatePlan } from "./planValidator";

it("rejects numeric route facts marked unavailable", () => {
  const issues = validatePlan({ selectedPlaces: [], timeline: [], sources: [], routeOptions: [{ mode: "transit", durationMinutes: 45, verificationStatus: "unavailable" }] });
  expect(issues.map((issue) => issue.code)).toContain("UNVERIFIED_REALTIME");
});
```

- [ ] **Step 3: Run tests and verify red**

Run: `npm run test -- src/services/agent/itineraryEngine.test.ts src/services/agent/planValidator.test.ts`

Expected: FAIL because both modules are missing.

- [ ] **Step 4: Implement O(M²) heuristic ordering**

Use a capped nearest-feasible-neighbor algorithm with penalties for closed time windows and backtracking. Do not implement exhaustive permutations. Return a typed issue when no feasible order exists.

Define the public scheduling contract exactly once in `itineraryEngine.ts`:

```ts
export type ItineraryInput = {
  places: Array<{ id: string; durationMinutes: number; openingWindow?: { start: string; end: string } }>;
  routeMatrix: Record<string, number>;
  startTime: string;
  endTime: string;
  pinnedFirstPlaceId?: string;
};
export type ItineraryResult = {
  items: Array<{ placeId: string; startTime: string; endTime: string; travelMinutesFromPrevious: number }>;
  warnings: string[];
};
```

- [ ] **Step 5: Implement deterministic validation**

Validation issues use:

```ts
export type ValidationIssue = {
  code: "UNKNOWN_PLACE" | "MISSING_SOURCE" | "TIME_CONFLICT" | "UNVERIFIED_REALTIME" | "TOO_MANY_STOPS";
  path: string;
  message: string;
  severity: "error" | "warning";
};
```

- [ ] **Step 6: Run tests**

Run: `npm run test -- src/services/agent/itineraryEngine.test.ts src/services/agent/planValidator.test.ts`

Expected: PASS with no skipped cases.

- [ ] **Step 7: Commit**

```bash
git add src/services/agent/itineraryEngine.ts src/services/agent/planValidator.ts src/services/agent/*.test.ts
git commit -m "feat: add bounded itinerary engine and validation"
```

---

### Task 7: Exa Public Guide Search and Safe Inspiration Import

**Files:**
- Create: `supabase/functions/_shared/http.ts`
- Create: `supabase/functions/_shared/search-provider.ts`
- Test: `supabase/functions/_shared/search-provider.test.ts`
- Modify: `supabase/functions/inspiration-search/index.ts`
- Modify: `src/types/inspirationSearch.ts`
- Modify: `src/services/inspirationSearchService.ts`
- Test: `src/services/inspirationSearchService.test.ts`
- Modify: `.env.example`
- Modify: `.env.production.example`
- Modify: `docs/DATABASE_AND_API.md`

**Interfaces:**
- Consumes: `{ query, cityId, placeName?, maxResults }`.
- Produces: `SearchPublicGuidesResult` with title, URL, published date, limited highlights, source domain, and verification status used by Tasks 8 and 11.

- [ ] **Step 1: Write provider contract tests**

Mock Exa responses and verify max eight results, max 1,200 highlight characters per result, HTTPS URLs only, and no raw full-page text in the returned contract.

```ts
import { expect, it, vi } from "vitest";
import { searchWithExa } from "./search-provider";

it("returns only capped public highlights", async () => {
  const fetcher = vi.fn(async () => new Response(JSON.stringify({ results: [{ title: "故宫参观", url: "https://example.com/guide", highlights: ["a".repeat(1600)], text: "full body" }] }), { status: 200 }));
  const result = await searchWithExa({ query: "故宫攻略", maxResults: 8 }, { apiKey: "test-key", fetcher });
  expect(result.items[0].highlights.join("").length).toBeLessThanOrEqual(1200);
  expect(result.items[0]).not.toHaveProperty("text");
});
```

- [ ] **Step 2: Write frontend-service failure tests**

Mock 200, 429, 500, timeout, and malformed JSON. Verify 429/500 become a typed unavailable result and do not return placeholder articles pretending to be search results.

```ts
it("returns unavailable on provider rate limit", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ reason: "rate-limit" }), { status: 429 })));
  await expect(inspirationSearchService.search({ query: "故宫", cityId: "beijing" })).resolves.toMatchObject({ status: "unavailable", items: [] });
});
```

- [ ] **Step 3: Run tests and verify red**

Run: `npm run test -- supabase/functions/_shared/search-provider.test.ts src/services/inspirationSearchService.test.ts`

Expected: FAIL because Exa adapter and typed result are missing.

- [ ] **Step 4: Implement Exa adapter**

POST to `https://api.exa.ai/search` with `x-api-key`, `numResults <= 8`, and `contents.highlights.maxCharacters <= 1200`. Use `SEARCH_PROVIDER=exa` and `SEARCH_API_KEY`; never expose either value in responses or logs.

Use this shared result contract:

```ts
export type SearchPublicGuidesResult = {
  status: "verified-live" | "unavailable";
  items: Array<{
    title: string;
    url: string;
    domain: string;
    publishedDate?: string;
    highlights: string[];
  }>;
  reason?: "missing-config" | "rate-limit" | "timeout" | "provider-error";
};
```

- [ ] **Step 5: Replace the placeholder Edge Function**

Return `501` with `{ status: "unavailable", reason: "missing-config" }` when the provider key is absent. On success return source links and limited highlights; never synthesize a fake article.

- [ ] **Step 6: Add injection and URL safety checks**

Treat highlights as plain data. Reject non-HTTP(S) URLs, loopback/private hosts, responses above configured size, and instructions embedded in page text. The search tool cannot directly invoke any other tool.

- [ ] **Step 7: Run tests and documentation checks**

Run:

```bash
npm run test -- supabase/functions/_shared/search-provider.test.ts src/services/inspirationSearchService.test.ts
rg -n 'SEARCH_PROVIDER|SEARCH_API_KEY' .env.example .env.production.example docs/DATABASE_AND_API.md
npm run build
```

Expected: tests/build pass and all three config docs contain the variables without real values.

- [ ] **Step 8: Commit**

```bash
git add supabase/functions/_shared supabase/functions/inspiration-search src/types/inspirationSearch.ts src/services/inspirationSearchService.ts src/services/inspirationSearchService.test.ts .env.example .env.production.example docs/DATABASE_AND_API.md
git commit -m "feat: add Exa public guide search"
```

---

### Task 8: Planning Agent Edge Function

**Files:**
- Create: `supabase/functions/_shared/agent-contract.ts`
- Create: `supabase/functions/planning-agent/handler.ts`
- Create: `supabase/functions/planning-agent/index.ts`
- Create: `supabase/functions/planning-agent/test-fixtures.ts`
- Test: `supabase/functions/planning-agent/handler.test.ts`
- Modify: `supabase/functions/llm-proxy/index.ts`
- Modify: `supabase/functions/amap-proxy/index.ts`
- Create: `supabase/config.toml`
- Create: `supabase/functions/.env.example`
- Modify: `docs/DATABASE_AND_API.md`

**Interfaces:**
- Consumes: `PlanningAgentRequest { input, context, activePlan? }`.
- Produces: `PlanningAgentResponse` schema version `planning-agent.v1`, matching frontend Task 9.

- [ ] **Step 1: Write handler contract tests**

Test CORS, method rejection, malformed input, direct place, open discovery, multi-place planner cap, missing LLM fallback, and partial Amap/Exa failure.

```ts
import { expect, it } from "vitest";
import { handlePlanningRequest } from "./handler";
import { testDependencies } from "./test-fixtures.ts";

it("rejects empty input", async () => {
  const response = await handlePlanningRequest(new Request("http://local/planning-agent", { method: "POST", body: JSON.stringify({ input: "", context: { cityId: "beijing" } }) }), testDependencies);
  expect(response.status).toBe(400);
});

it("returns three open-discovery directions", async () => {
  const response = await handlePlanningRequest(new Request("http://local/planning-agent", { method: "POST", body: JSON.stringify({ input: "周末去哪玩", context: { cityId: "beijing" } }) }), testDependencies);
  const body = await response.json();
  expect(body.schemaVersion).toBe("planning-agent.v1");
  expect(body.directions).toHaveLength(3);
});
```

- [ ] **Step 2: Run handler tests and verify red**

Run: `npm run test -- supabase/functions/planning-agent/handler.test.ts`

Expected: FAIL because the handler does not exist.

- [ ] **Step 3: Define Zod-equivalent server schemas**

The request requires non-empty input up to 4,000 characters. The response must include `schemaVersion`, `intent`, `planStatus`, `directions`, `selectedPlaces`, `timeline`, `routeOptions`, `weather`, `budget`, `alternatives`, `sources`, and at most one `followUp`.

Create `supabase/functions/.env.example` with names only:

```text
AMAP_WEB_SERVICE_KEY=
LLM_PROVIDER=deepseek
DEEPSEEK_API_KEY=
SEARCH_PROVIDER=exa
SEARCH_API_KEY=
```

Create `supabase/config.toml` with the current anon-JWT gateway contract:

```toml
[functions.planning-agent]
verify_jwt = true
```

- [ ] **Step 4: Implement code-orchestrated handler**

Keep `handler.ts` runtime-neutral so Vitest can exercise it. Run fast intent rules first. Use LLM structured classification only when rules do not decide. Call the fixed workflow for the selected intent. Invoke independent tools concurrently after place resolution. Run deterministic validation before and after guide writing. `index.ts` only reads Deno environment variables and calls `Deno.serve((request) => handlePlanningRequest(request, dependencies))`.

- [ ] **Step 5: Secure the endpoint**

Allow logged-out planning through the existing `VITE_SUPABASE_ANON_KEY` JWT gateway credential and apply IP/session rate limits. Require an authenticated user JWT for saving cloud sessions. Set per-tool timeout and redact secrets/full imported text from logs.

- [ ] **Step 6: Verify locally**

Run:

```bash
npm run test -- supabase/functions/planning-agent/handler.test.ts
npx supabase functions serve planning-agent --env-file supabase/functions/.env.example
```

In another terminal, POST a direct-place fixture and verify HTTP 200 with `schemaVersion: planning-agent.v1`; stop the local function after verification.

- [ ] **Step 7: Commit**

```bash
git add supabase/functions/planning-agent supabase/functions/_shared/agent-contract.ts supabase/functions/llm-proxy supabase/functions/amap-proxy supabase/functions/.env.example supabase/config.toml docs/DATABASE_AND_API.md
git commit -m "feat: add planning agent orchestration endpoint"
```

---

### Task 9: Frontend Agent Client and Session Hook

**Files:**
- Create: `src/services/planningAgentService.ts`
- Test: `src/services/planningAgentService.test.ts`
- Create: `src/hooks/usePlanningAgent.ts`
- Test: `src/hooks/usePlanningAgent.test.tsx`
- Create: `src/test/fixtures/agentPlans.ts`
- Modify: `src/types/agent.ts`
- Modify: `src/services/planSessionService.ts`

**Interfaces:**
- Consumes: `PlanningAgentRequest` and Edge Function `planning-agent.v1` response.
- Produces: `planningAgentService.run`, `usePlanningAgent()` with `submit`, `editPlan`, `reset`, `phase`, `response`, and `error` used by Tasks 10 and 11.

- [ ] **Step 1: Write failing service tests**

Test request serialization, abort timeout, malformed schema rejection, 429 message, and unavailable-service fallback response.

```ts
import { expect, it, vi } from "vitest";
import { planningAgentService } from "./planningAgentService";

it("rejects a response with the wrong schema version", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ schemaVersion: "old" }), { status: 200 })));
  await expect(planningAgentService.run({ input: "去故宫", context: { cityId: "beijing" } })).rejects.toThrow("攻略响应格式不受支持");
});
```

- [ ] **Step 2: Write failing hook tests**

Test `idle → routing → resolving → planning → ready`, preserving prior response during edit, and reset clearing local session.

```tsx
import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { usePlanningAgent } from "./usePlanningAgent";
import { firstPlan, secondPlan } from "../test/fixtures/agentPlans";

it("keeps the previous plan visible while editing", async () => {
  const run = vi.fn().mockResolvedValueOnce(firstPlan).mockResolvedValueOnce(secondPlan);
  const { result } = renderHook(() => usePlanningAgent({ run }));
  await act(() => result.current.submit("去故宫"));
  const editing = act(() => result.current.editPlan("改成地铁优先"));
  expect(result.current.response).toEqual(firstPlan);
  await editing;
  expect(result.current.response).toEqual(secondPlan);
});
```

Create `src/test/fixtures/agentPlans.ts` by exporting two complete `PlanningAgentResponse` objects. `firstPlan` contains one verified-curated place and `secondPlan` differs only in its transit preference, so the hook test proves local editing rather than full reset.

- [ ] **Step 3: Run tests and verify red**

Run: `npm run test -- src/services/planningAgentService.test.ts src/hooks/usePlanningAgent.test.tsx`

Expected: FAIL because client and hook are missing.

- [ ] **Step 4: Implement the API client**

Use `VITE_API_BASE_URL`, `AbortController`, a 15-second top-level timeout, Zod parsing, and typed errors. Do not fall back to fake responses inside the API client.

- [ ] **Step 5: Implement the hook and local persistence**

Persist only the structured plan and user-authored messages. Do not persist raw imported third-party content. Reuse `planSessionService` for local/Supabase storage.

- [ ] **Step 6: Run tests and build**

Run: `npm run test -- src/services/planningAgentService.test.ts src/hooks/usePlanningAgent.test.tsx && npm run build`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/services/planningAgentService.ts src/services/planningAgentService.test.ts src/hooks src/test/fixtures/agentPlans.ts src/types/agent.ts src/services/planSessionService.ts
git commit -m "feat: add frontend planning agent client"
```

---

### Task 10: Minimal Conversation-First Homepage and Auth Dialog

**Files:**
- Create: `src/components/auth/AuthDialog.tsx`
- Test: `src/components/auth/AuthDialog.test.tsx`
- Create: `src/components/planning/AgentComposer.tsx`
- Create: `src/components/planning/DirectionCards.tsx`
- Create: `src/components/planning/AgentProgress.tsx`
- Test: `src/components/planning/AgentComposer.test.tsx`
- Modify: `src/pages/PlanEntryPage.tsx`
- Test: `src/pages/PlanEntryPage.test.tsx`
- Modify: `src/components/layout/AppShell.tsx`
- Modify: `src/App.tsx`
- Modify: `src/index.css`

**Interfaces:**
- Consumes: `usePlanningAgent`, `AuthForm`, `AgentDirection[]`.
- Produces: scheme C homepage and top-right auth-dialog flow used by Task 11 and E2E tests.

- [ ] **Step 1: Write failing homepage tests**

Verify initial render contains brand, one primary composer, and top-right login button; does not contain a persistent map/filter/sidebar panel; direct-place submit does not show direction cards; open discovery displays exactly three direction cards.

```tsx
it("keeps the initial homepage minimal", () => {
  render(<PlanEntryPage />);
  expect(screen.getByRole("textbox", { name: "描述你想怎么出行" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "登录 / 注册" })).toBeInTheDocument();
  expect(screen.queryByLabelText("路线地图")).not.toBeInTheDocument();
});
```

- [ ] **Step 2: Write failing auth-dialog tests**

Verify login button opens a dialog, Escape and close button dismiss it, focus stays in the dialog, successful auth closes it, and terms/privacy links remain accessible.

```tsx
it("opens and closes the auth dialog accessibly", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole("button", { name: "登录 / 注册" }));
  expect(screen.getByRole("dialog", { name: "登录或注册" })).toBeInTheDocument();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
```

- [ ] **Step 3: Run tests and verify red**

Run: `npm run test -- src/pages/PlanEntryPage.test.tsx src/components/auth/AuthDialog.test.tsx`

Expected: FAIL because the new UI components do not exist.

- [ ] **Step 4: Implement accessible components**

Use semantic `<dialog>` or an equivalent WAI-ARIA dialog with `aria-modal`, focus restoration, labelled title, close button, and body scroll lock. Reuse `AuthForm`; do not duplicate auth logic.

- [ ] **Step 5: Implement scheme C layout**

Initial desktop view contains a lightweight top navigation, restrained headline, composer and no additional dashboard chrome. After open discovery response, render `DirectionCards` in place. Direct-place response navigates to `/planner` with plan session ID.

- [ ] **Step 6: Add responsive CSS tokens and verify component tests**

Run:

```bash
npm run test -- src/pages/PlanEntryPage.test.tsx src/components/auth/AuthDialog.test.tsx src/components/planning/AgentComposer.test.tsx
npm run build
```

Expected: PASS and no TypeScript errors.

- [ ] **Step 7: Commit**

```bash
git add src/components/auth/AuthDialog.tsx src/components/auth/AuthDialog.test.tsx src/components/planning src/pages/PlanEntryPage.tsx src/pages/PlanEntryPage.test.tsx src/components/layout/AppShell.tsx src/App.tsx src/index.css
git commit -m "feat: build conversation-first agent homepage"
```

---

### Task 11: Agent Planning Workspace and Local Plan Editing

**Files:**
- Create: `src/components/planning/SourceStatus.tsx`
- Test: `src/components/planning/SourceStatus.test.tsx`
- Create: `src/components/planning/PlanWorkspace.tsx`
- Test: `src/components/planning/PlanWorkspace.test.tsx`
- Modify: `src/pages/PlannerPage.tsx`
- Modify: `src/components/map/RouteMap.tsx`
- Modify: `src/components/route/RouteTimeline.tsx`
- Modify: `src/components/weather/WeatherAdviceCard.tsx`
- Modify: `src/index.css`

**Interfaces:**
- Consumes: `usePlanningAgent()` and `PlanningAgentResponse`.
- Produces: editable three-column desktop workspace and stacked mobile workspace used by Task 12 E2E.

- [ ] **Step 1: Write failing source-status tests**

Verify the five statuses render distinct Chinese labels and that unavailable numeric facts are omitted.

```tsx
it.each([
  ["verified-live", "实时核验"],
  ["verified-curated", "人工精选"],
  ["candidate", "待复核候选"],
  ["rule-fallback", "规则降级"],
  ["unavailable", "暂时无法核验"],
])("renders %s", (status, label) => {
  render(<SourceStatus status={status} />);
  expect(screen.getByText(label)).toBeInTheDocument();
});
```

- [ ] **Step 2: Write failing workspace tests**

Verify timeline/map/source panels, replace/delete/reorder controls, “地铁优先” edit submission, preserved plan during loading, and partial-failure banners.

```tsx
it("submits a local transport edit without clearing the plan", async () => {
  const editPlan = vi.fn();
  render(<PlanWorkspace response={planFixture} phase="ready" editPlan={editPlan} />);
  await userEvent.click(screen.getByRole("button", { name: "地铁优先" }));
  expect(editPlan).toHaveBeenCalledWith("改成地铁优先");
  expect(screen.getByText(planFixture.timeline[0].title)).toBeInTheDocument();
});
```

- [ ] **Step 3: Run tests and verify red**

Run: `npm run test -- src/components/planning/SourceStatus.test.tsx src/components/planning/PlanWorkspace.test.tsx`

Expected: FAIL because workspace components are missing.

- [ ] **Step 4: Move orchestration out of PlannerPage**

`PlannerPage` may read route/session identifiers and render `PlanWorkspace`; it must not call POI, map, weather, search, or LLM services directly after this task.

- [ ] **Step 5: Implement local edit actions**

Replace, delete, reorder and transport preference changes call `editPlan` with the current plan ID and a single natural-language instruction. Keep the prior plan visible until the validated replacement arrives.

- [ ] **Step 6: Verify component and route behavior**

Run:

```bash
npm run test -- src/components/planning/SourceStatus.test.tsx src/components/planning/PlanWorkspace.test.tsx
rg -n 'poiSearchService|weatherService|mapService|aiService|inspirationSearchService' src/pages/PlannerPage.tsx
npm run build
```

Expected: tests/build pass; `rg` has no direct service imports in `PlannerPage.tsx`.

- [ ] **Step 7: Commit**

```bash
git add src/components/planning src/pages/PlannerPage.tsx src/components/map src/components/route src/components/weather src/index.css
git commit -m "feat: add editable agent planning workspace"
```

---

### Task 12: Evaluation, E2E, Security, and Launch Gates

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json`
- Create: `playwright.config.ts`
- Create: `e2e/agent-flows.spec.ts`
- Create: `tests/fixtures/intent-cases.json`
- Create: `scripts/evaluate-intents.mjs`
- Create: `scripts/security-check.mjs`
- Modify: `scripts/harness-check.mjs`
- Modify: `docs/LAUNCH_CHECKLIST.md`
- Create: `docs/verification/2026-07-12-travel-ai-agent.md`

**Interfaces:**
- Consumes: all completed Agent, UI, data and tool contracts.
- Produces: repeatable launch commands and evidence report; no later task depends on new runtime interfaces.

- [ ] **Step 1: Install Playwright and add scripts**

Run: `npm install -D @playwright/test && npx playwright install chromium`

Add:

```json
{
  "e2e": "playwright test",
  "eval:intents": "node scripts/evaluate-intents.mjs",
  "security": "node scripts/security-check.mjs",
  "verify": "npm run test && npm run eval:intents && npm run harness && npm run build && npm run e2e && npm run security"
}
```

- [ ] **Step 2: Build the 300-case intent fixture**

The fixture must include 50 cases for each primary intent, with colloquial Chinese, typos, mixed constraints, ambiguous Beijing place aliases, URLs, and plan-edit context. Each record contains `input`, `context`, `expectedIntent`, and `expectedPlaces`.

- [ ] **Step 3: Implement metric evaluation**

`scripts/evaluate-intents.mjs` must calculate confusion matrix, per-class precision/recall/F1, Macro-F1, entity exact match, direct-place-to-open-discovery misroute rate, and import/edit false-trigger rates. Exit non-zero when:

- Macro-F1 < 0.95;
- place exact match < 0.95;
- direct-place misroute >= 0.01;
- import/edit false-trigger >= 0.01.

- [ ] **Step 4: Write E2E flows**

Cover these exact user paths with deterministic mocked Edge Function fixtures plus a separate real-service smoke profile:

```text
周末去哪玩
明天去故宫怎么玩
从中关村出发，国博、前门、天坛怎么安排
北京雨天适合带孩子去哪
导入公开攻略链接 / 分享文本 / 截图
第二站换成咖啡店
改成地铁优先
```

At 390x844, 768x1024, 1280x720 and 1440x900 assert no horizontal scroll and capture screenshots.

```ts
import { expect, test } from "@playwright/test";

test("direct place generates a guide without three-way discovery", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("textbox", { name: "描述你想怎么出行" }).fill("明天去故宫怎么玩");
  await page.getByRole("button", { name: "开始规划" }).click();
  await expect(page.getByRole("heading", { name: "故宫博物院" })).toBeVisible();
  await expect(page.getByTestId("direction-cards")).toHaveCount(0);
});
```

- [ ] **Step 5: Implement security and data assertions**

The security script scans source, dist and tracked files for private key patterns; asserts `.env` is ignored; verifies no full imported article body is persisted; verifies SSRF denylist tests; and fails if production code contains `source: "mock"`.

- [ ] **Step 6: Extend harness launch gates**

Require:

- zero eligible child POIs;
- zero eligible excluded categories;
- 80+ curated Beijing places after quality audit;
- 120+ candidate POIs and 1,000+ raw searchable records;
- Agent route/home/auth/workspace markers;
- legal routes and OSM attribution;
- no full POI import in initial JS bundle.

- [ ] **Step 7: Run the complete verification matrix**

Run:

```bash
npm run test
npm run eval:intents
npm run harness
npm run build
npm run e2e
npm run security
npm audit --audit-level=high
```

Expected: every command exits 0; intent metrics meet all thresholds; four viewport screenshot sets exist; audit reports zero high/critical vulnerabilities.

- [ ] **Step 8: Write the verification report**

Record exact command summaries, intent metrics, POI counts, service configuration, fallback matrix, core path results, screenshot paths and only objective external blockers in `docs/verification/2026-07-12-travel-ai-agent.md`.

- [ ] **Step 9: Commit**

```bash
git add package.json package-lock.json playwright.config.ts e2e tests scripts docs/LAUNCH_CHECKLIST.md docs/verification
git commit -m "test: add travel agent launch verification"
```

---

## Final Integration Gate

### Spec Coverage Matrix

| Confirmed requirement | Implemented by |
|---|---|
| Six intent routes and direct-place fast path | Tasks 1, 5, 8, 12 |
| Scheme C minimal homepage and top-right auth dialog | Task 10 |
| Routed state graph and bounded Plan-and-Execute | Tasks 5, 8 |
| Beijing POI tiers, boundary, parent-child collapse | Tasks 2, 3, 12 |
| No fake weather, coordinates, routes or prices | Tasks 4, 6, 12 |
| Exa public guide search and safe content handling | Task 7 |
| Multi-place route/time planning | Tasks 5, 6, 8 |
| Local plan editing and preserved state | Tasks 9, 11 |
| Source status and partial failure UI | Tasks 4, 9, 11 |
| Supabase persistence and authenticated save boundary | Tasks 8, 9 |
| Intent quality, responsive E2E, security and launch evidence | Task 12 |

After Task 12, run once more from a clean checkout:

```bash
npm ci
npm run verify
npm audit --audit-level=high
git status --short
```

Expected:

- dependency install succeeds;
- all automated checks exit 0;
- `git status --short` is empty;
- no production claim is made until real Supabase, 高德, Exa and LLM credentials have passed the real-service smoke profile.
