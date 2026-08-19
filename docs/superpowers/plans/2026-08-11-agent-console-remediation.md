# Agent Console Production Remediation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 修复 Agent Console 当前验收发现的数据真实性、云端持久化、行程足迹、探索地图、历史攻略和响应式交互缺陷，并以真实浏览器证据重新完成生产验收。

**Architecture:** 保留现有 React/Vite/Supabase 架构和所有旧路由，以 service 层为修复中心：消息携带自己的 PlanSession 快照，地图只消费经过来源校验的数据，localStorage 写入继续作为未登录和失败降级，登录后由同步协调器完成 RLS 安全的云端写入与恢复。核心闭环完成后，再补 Playwright 浏览器路径和四档截图，不以服务层 Vitest 冒充 E2E。

**Tech Stack:** React 19、TypeScript、Vite、React Router、Tailwind CSS、lucide-react、Supabase、Amap JS API、Vitest、Playwright。

## Global Constraints

- 必须先阅读根目录 `AGENTS.md` 和 `docs/superpowers/specs/2026-08-11-agent-console-remediation-design.md`。
- 保留现有 `/`、`/app`、`/app/explore`、`/app/trips`、`/app/settings` 和全部旧路由。
- 不删除、迁移或清空用户现有 localStorage 数据；新字段必须向后兼容。
- 不删除已有功能。发现无用功能时只写候选清单，等待用户确认。
- 不触碰或提交当前工作区中与本计划无关的 `.gitignore`、`demo-提交文件/`、`model-evaluation-private/`、`public/assets/`、`supabase/.temp/` 变更。
- 不在源码、文档、localStorage、测试输出或构建产物中写入或打印真实私密 Key。
- 页面组件不得直接调用私密第三方 API；外部服务必须经过 service 层或后端代理。
- 不得硬编码或伪造坐标、评分、营业时间、票价、路线时间、路线费用、天气和数据来源。
- 用户取消生成不得继续进入 fallback；网络错误、超时和 schema 错误才允许进入有标记的规则 fallback。
- 每项功能先写会失败的回归测试，再做最小实现；每个 Task 单独提交。
- 每次提交前运行该 Task 的目标测试；最终必须运行 `npm run harness`、`npm test`、`npm run build`、`npm audit --audit-level=high`、`npm run verify:live` 和 `npm run test:agent-console`。

---

## Task 0: Reconcile the Remote Supabase Schema Before Cloud Closure

云端对话、行程和足迹闭环必须先通过数据库迁移闸门，不能把 REST 404 当成前端空状态。数据库密码只允许通过本机受保护输入或本地未跟踪凭据临时传给 CLI，不写入源码、文档、日志或构建产物。

- [x] **Step 1: Audit the remote schema without exposing credentials**

Read-only REST checks recorded `places`、`visit_records`、`guide_runs` as reachable, while `plan_sessions`、`conversations`、`conversation_messages`、`trips`、`trip_items`、`feedback_items` were missing from the PostgREST schema.

- [x] **Step 2: Compare migration history and preview the forward change**

Use the IPv4-compatible Supabase Pooler connection when the direct database endpoint cannot complete PostgreSQL SSL negotiation:

```bash
POOLER_URL="$(<supabase/.temp/pooler-url)"
npx supabase migration list --db-url "$POOLER_URL"
npx supabase db push --db-url "$POOLER_URL" --dry-run
```

The dry-run was reviewed before applying the local migrations. It contained no data deletion or table-drop operation. The two migration files were made rerunnable by replacing unsupported `CREATE POLICY IF NOT EXISTS` syntax with `DROP POLICY IF EXISTS` followed by `CREATE POLICY`.

- [x] **Step 3: Apply the non-destructive migrations**

The nine local migrations through `202608110004` were applied through the Pooler connection. The password was not committed, printed, or retained in the repository.

- [x] **Step 4: Verify tables, columns, RLS, and migration history**

Post-apply evidence:

  - all nine audited tables return REST 200;
  - `visit_records.source_trip_id`, `conversation_messages.plan_session_id`, and `conversation_messages.plan_session_snapshot` are available;
  - direct catalog inspection reports `relrowsecurity = true` and at least one policy for every audited table;
  - the remote migration history contains all nine expected migration versions.

Do not proceed to claim cloud persistence is complete unless this gate and the authenticated application-path checks both pass.

---

## File Responsibility Map

**Existing files to modify**

- `src/types/conversation.ts`：消息与 PlanSession 的稳定绑定字段。
- `src/types/planSession.ts`：可选地理与生成来源事实，不破坏旧数据。
- `src/components/agent/TravelChat.tsx`：每条消息使用自己的方案、取消与错误状态。
- `src/components/agent/GuideMessageCard.tsx`：安全 Markdown、真实地图模型、保存错误提示。
- `src/components/agent/ChatComposer.tsx`：链接识别与附件状态。
- `src/services/conversationService.ts`：本地兼容迁移、消息快照、持久化更新入口。
- `src/services/tripService.ts`：异步完成行程、幂等足迹和云端同步入口。
- `src/services/agentRuntimeService.ts`：组合 signal、区分取消/超时/失败。
- `src/components/map/RouteMap.tsx`：无坐标不发请求、来源真实。
- `src/pages/ExplorePage.tsx`：地图与结果栏布局。
- `src/pages/ConsoleHomePage.tsx`：历史记录抽屉。
- `src/components/layout/ConsoleSidebar.tsx`：折叠态边界修复。
- `src/components/settings/ServiceHealthBoard.tsx`：真实探活或诚实配置状态。
- `src/components/trip/TripDetailView.tsx`：完成状态、足迹结果和错误反馈。
- `package.json`、`package-lock.json`：Markdown 和 Playwright 依赖、浏览器验收脚本。
- `docs/acceptance/agent-console-final-acceptance.md`：用新证据替换当前提前完成声明。

**New files to create**

- `src/services/guideMapModel.ts`：PlanSession 到地图展示模型的纯转换。
- `src/services/guideMapModel.test.ts`：地图真实性回归测试。
- `src/components/agent/SafeMarkdown.tsx`：禁止原始 HTML 的 Markdown 渲染。
- `src/services/cloudSyncService.ts`：用户身份、实体 mapper、push/pull/merge 协调。
- `src/services/cloudSyncService.test.ts`：RLS 字段与合并策略测试。
- `src/services/tripCompletionService.ts`：完成行程和创建足迹的幂等应用服务。
- `src/services/tripCompletionService.test.ts`：完整与重复完成测试。
- `src/services/amapBrowserService.ts`：共享、可复用的浏览器 AMap loader。
- `src/components/explore/ExploreMapPanel.tsx`：地图标记和降级列表容器。
- `src/components/explore/ExploreResultsPanel.tsx`：搜索结果、来源和攻略入口。
- `src/components/agent/ConversationHistoryDrawer.tsx`：平板和移动端历史抽屉。
- `src/services/serviceProbeService.ts`：安全服务状态探活。
- `playwright.config.ts`：本地 preview 浏览器测试配置。
- `tests/e2e/agent-console.spec.ts`：真实核心用户路径。
- `scripts/capture-agent-console-screenshots.mjs`：四档验收截图。
- `docs/acceptance/agent-console-remediation-checklist.md`：逐项验收记录。

## Task 1: Lock the Baseline and Add Truthfulness Regression Tests

**Files:**
- Create: `src/services/guideMapModel.ts`
- Create: `src/services/guideMapModel.test.ts`
- Modify: `src/types/planSession.ts`
- Test: `src/services/guideMapModel.test.ts`

**Interfaces:**
- Produces: `PlanSession.originPoint?`, `PlanSession.destinationPoint?`, `PlanSession.generationSource?` 兼容字段。
- Produces: `buildGuideMapModel(session: PlanSession): GuideMapModel` 和后续 Task 2 使用的真实性断言。

- [ ] **Step 1: Record the exact baseline without modifying it**

Run:

```bash
git status --short
git log -1 --oneline
npm run harness
npm test
npm run build
```

Expected: harness、test、build 均为 PASS；把工作区无关变更复制到本次执行日志，后续每次提交都核对没有夹带。

- [ ] **Step 2: Extend PlanSession with optional factual fields**

Add only optional fields so old localStorage remains readable:

```ts
import type { GeoPoint } from "./route";

export type PlanGenerationSource = "ai" | "rules";

export type PlanSession = {
  // existing fields stay unchanged
  originPoint?: GeoPoint;
  destinationPoint?: GeoPoint;
  generationSource?: PlanGenerationSource;
};
```

- [ ] **Step 3: Write failing truthfulness tests**

Create tests that assert:

```ts
it("does not invent Beijing coordinates for a Shanghai plan", () => {
  const model = buildGuideMapModel(shanghaiPlanWithoutCoordinates);
  expect(model.originPoint).toBeUndefined();
  expect(model.destinationPoint).toBeUndefined();
  expect(model.dataState).toBe("unavailable");
});

it("does not call estimated routes live AMap data", () => {
  const model = buildGuideMapModel(planWithMockRoute);
  expect(model.dataState).toBe("estimated");
  expect(model.transportOptions.every((item) => item.source !== "amap")).toBe(true);
});

it("preserves verified AMap coordinates and routes", () => {
  const model = buildGuideMapModel(planWithVerifiedAmapData);
  expect(model.dataState).toBe("live");
});
```

- [ ] **Step 4: Run the focused test and verify RED**

Run:

```bash
npx vitest run src/services/guideMapModel.test.ts
```

Expected: FAIL because `buildGuideMapModel` does not exist.

- [ ] **Step 5: Implement the minimal pure mapper and verify GREEN**

Implement the `GuideMapModel` interface and a mapper that preserves only existing PlanSession coordinates/options. It must return `live` only when both coordinates exist and at least one route option has `source: "amap"`; return `estimated` for non-AMap options; otherwise return `unavailable`.

Run:

```bash
npx vitest run src/services/guideMapModel.test.ts
```

Expected: PASS.

- [ ] **Step 6: Commit the compatible type, mapper and test**

```bash
git add src/types/planSession.ts src/services/guideMapModel.ts src/services/guideMapModel.test.ts
git commit -m "feat: define guide map truthfulness contract"
```

## Task 2: Remove Fabricated Guide and Route Facts

**Files:**
- Modify: `src/services/guideMapModel.ts`
- Modify: `src/components/agent/GuideMessageCard.tsx`
- Modify: `src/components/map/RouteMap.tsx`
- Modify: `src/services/deterministicAgentRuntime.ts`
- Test: `src/services/guideMapModel.test.ts`

**Interfaces:**
- Consumes: optional factual fields and `buildGuideMapModel()` introduced in Task 1.
- Produces: truthful Guide card and RouteMap rendering.

- [ ] **Step 1: Re-run the pure view-model contract before UI changes**

```bash
npx vitest run src/services/guideMapModel.test.ts
```

Expected: PASS before touching `GuideMessageCard` and `RouteMap`.

- [ ] **Step 2: Replace the hard-coded adapter in GuideMessageCard**

Delete the local `planSessionToGuidePlan()` implementation. Do not create default Place facts, rating 4.8, “全天开放”, fixed Beijing coordinates, `￥5`, `约￥25`, or unconditional `generationSource: "ai"`.

Render `RouteMap` only with `GuideMapModel`. If coordinates are missing, render an explicit “当前方案没有可核验坐标，可从探索页重新定位” state.

- [ ] **Step 3: Make RouteMap reject unverifiable endpoints**

Before loading AMap, require both points. The map must not call `route.search()` when either point is absent. Footer rules:

- `live`: “高德实时路线数据”；
- `estimated`: “本地路线估算”；
- `unavailable`: “暂无可核验路线”。

- [ ] **Step 4: Make deterministic output truthful**

Set `generationSource: "rules"`. Keep estimated route source as `mock` for backward compatibility, but change copy to “本地规则估算，实际时间和费用以地图服务为准”. Never assign AMap coordinates unless a real service response supplied them.

- [ ] **Step 5: Run focused and existing route tests**

```bash
npx vitest run src/services/guideMapModel.test.ts
```

Expected: PASS. `RouteMap` 的浏览器渲染和请求阻断由 Task 11 Playwright 覆盖，不引入额外 DOM 测试框架。

- [ ] **Step 6: Commit**

```bash
git add src/services/guideMapModel.ts src/services/guideMapModel.test.ts src/components/agent/GuideMessageCard.tsx src/components/map/RouteMap.tsx src/services/deterministicAgentRuntime.ts
git commit -m "fix: remove fabricated guide map facts"
```

## Task 3: Persist Each Guide Message with Its Own PlanSession

**Files:**
- Modify: `src/types/conversation.ts`
- Modify: `src/services/conversationService.ts`
- Modify: `src/components/agent/TravelChat.tsx`
- Create: `src/components/agent/SafeMarkdown.tsx`
- Modify: `src/components/agent/GuideMessageCard.tsx`
- Modify: `package.json`
- Modify: `package-lock.json`
- Create: `supabase/migrations/202608110002_message_plan_snapshot.sql`
- Test: `src/services/conversationService.test.ts`

**Interfaces:**
- Produces: `ConversationMessage.planSessionId?` and `ConversationMessage.planSessionSnapshot?`.
- Produces: `conversationService.update(id, patch)` or a specific `setLatestPlanSession(id, planSessionId)` that persists.

- [ ] **Step 1: Write failing persistence tests**

Tests must prove:

```ts
const message = conversationService.addMessage({
  conversationId: conv.id,
  role: "assistant",
  kind: "guide",
  content: "### 上海攻略",
  attachmentIds: [],
  sourceAudit: [],
  planSessionId: shanghaiPlan.id,
  planSessionSnapshot: shanghaiPlan,
});
expect(conversationService.getMessages(conv.id)[0].planSessionSnapshot?.destination).toBe("上海");
```

Also create two guide messages with different snapshots and assert they stay distinct after service reload/reset of module state. Add a test that `setLatestPlanSession()` survives a fresh `get()`.

- [ ] **Step 2: Verify RED**

```bash
npx vitest run src/services/conversationService.test.ts
```

Expected: FAIL because the message type and persisted update API are missing.

- [ ] **Step 3: Add optional message fields and storage compatibility**

Add optional fields only. Old messages without them remain valid. Make `addMessage()` persist the snapshot. Add a real update method that reads the conversation array, updates the target, and calls `writeStorage()`.

- [ ] **Step 4: Bind TravelChat per message**

Remove the single `activePlanSession` state. When the runtime returns a plan, add the assistant message with that exact snapshot. In the render loop pass `msg.planSessionSnapshot`, not a global latest plan. For legacy data, resolve only the final guide message from `latestPlanSessionId`; never assign one plan to every message.

- [ ] **Step 5: Add safe Markdown rendering**

Install:

```bash
npm install react-markdown remark-gfm
```

`SafeMarkdown.tsx` must use `react-markdown` and `remark-gfm`, must not add `rehype-raw`, and must force external links to `target="_blank"` with `rel="noreferrer noopener"`. Replace the plain `{content}` renderer.

- [ ] **Step 6: Add cloud columns with a forward migration**

不修改可能已经部署的 `202608110001_agent_console.sql`，始终创建新的前向迁移：

```sql
alter table public.conversation_messages
  add column if not exists plan_session_id text,
  add column if not exists plan_session_snapshot jsonb;
```

Do not drop or rewrite existing rows.

- [ ] **Step 7: Run tests and build**

```bash
npx vitest run src/services/conversationService.test.ts
npm run build
```

Expected: PASS; screenshot-visible raw `####` and `**` no longer appear as syntax.

- [ ] **Step 8: Commit**

```bash
git add src/types/conversation.ts src/services/conversationService.ts src/components/agent/TravelChat.tsx src/components/agent/SafeMarkdown.tsx src/components/agent/GuideMessageCard.tsx package.json package-lock.json supabase/migrations/202608110002_message_plan_snapshot.sql
git commit -m "fix: persist structured guide messages"
```

## Task 4: Implement RLS-Safe Cloud Synchronization

**Files:**
- Create: `src/services/cloudSyncService.ts`
- Create: `src/services/cloudSyncService.test.ts`
- Modify: `src/services/conversationService.ts`
- Modify: `src/services/tripService.ts`
- Modify: `src/services/attachmentService.ts`
- Modify: `src/pages/ConsoleHomePage.tsx`
- Modify: `src/pages/TripsConsolePage.tsx`
- Test: `src/services/cloudSyncService.test.ts`

**Interfaces:**
- Produces: `cloudSyncService.pushConversationGraph(conversationId): Promise<SyncResult>`.
- Produces: `cloudSyncService.pushTripGraph(tripId): Promise<SyncResult>`.
- Produces: `cloudSyncService.pullAndMergeWorkspace(): Promise<WorkspaceMergeResult>`.

- [ ] **Step 1: Write mapper and RLS failing tests**

Mock Supabase and assert every row contains the same authenticated `user_id`:

```ts
expect(conversationRow).toMatchObject({ user_id: "user-123" });
expect(messageRow).toMatchObject({ user_id: "user-123", conversation_id: conv.id });
expect(tripRow).toMatchObject({ user_id: "user-123" });
expect(itemRow).toMatchObject({ user_id: "user-123", trip_id: trip.id });
```

Assert unauthenticated calls return `{ status: "local" }` and never call `.from()`.

- [ ] **Step 2: Verify RED**

```bash
npx vitest run src/services/cloudSyncService.test.ts
```

- [ ] **Step 3: Implement explicit entity mappers**

The service must call `supabase.auth.getUser()`, reject missing users for cloud writes, and map camelCase fields explicitly. Upsert order must respect foreign keys:

1. conversations;
2. conversation_messages and conversation_attachments;
3. trips;
4. trip_items.

Never send `undefined` as a destructive overwrite; omit optional fields or map to `null` intentionally.

- [ ] **Step 4: Add local-first synchronization hooks**

Keep existing local methods usable. After local success, UI call sites trigger the graph sync and expose non-blocking sync status. Do not silently claim `persistence: "supabase"` until the remote write succeeds.

- [ ] **Step 5: Implement pull-and-merge**

Fetch only the authenticated user's rows. Merge by `id`; newer `updated_at` wins for mutable parents. Messages and items are merged by id. Never delete local guest data automatically. On first authenticated merge, preserve guest items and attempt to upload them under the user.

- [ ] **Step 6: Call pull on authenticated workspace entry**

On `/app` and `/app/trips` mount, call pull-and-merge only when Supabase is configured and a real cloud user exists. Show a small sync error status without blocking local content.

- [ ] **Step 7: Run focused tests and migration tests**

```bash
npx vitest run src/services/cloudSyncService.test.ts src/services/conversationService.test.ts src/services/tripService.test.ts supabase/migrations/202608110001_agent_console.test.ts
npm run build
```

- [ ] **Step 8: Commit**

```bash
git add src/services/cloudSyncService.ts src/services/cloudSyncService.test.ts src/services/conversationService.ts src/services/tripService.ts src/services/attachmentService.ts src/pages/ConsoleHomePage.tsx src/pages/TripsConsolePage.tsx
git commit -m "fix: synchronize agent workspace with supabase"
```

## Task 5: Make Trip Completion Create Idempotent Footprints

**Files:**
- Create: `src/services/tripCompletionService.ts`
- Create: `src/services/tripCompletionService.test.ts`
- Create: `src/services/appDataService.test.ts`
- Modify: `src/services/tripService.ts`
- Modify: `src/services/storageService.ts`
- Modify: `src/components/trip/TripDetailView.tsx`
- Modify: `src/types/user.ts`
- Create: `supabase/migrations/202608110003_visit_source_trip.sql`

**Interfaces:**
- Produces: `completeTripWithFootprints(tripId: string): Promise<TripCompletionResult>`.

- [ ] **Step 1: Write failing completion tests**

Cover:

```ts
expect(result.trip.status).toBe("completed");
expect(result.createdFootprintCount).toBe(2);
expect(storageService.getVisits()).toHaveLength(2);
```

Use duplicate `placeId` items and an item without `placeId`; assert deduplication and explicit skipped count. Call completion twice and assert visit count does not increase.

- [ ] **Step 2: Verify RED**

```bash
npx vitest run src/services/tripCompletionService.test.ts
```

- [ ] **Step 3: Implement atomic local state construction**

Read trip, items and visits first; construct new arrays in memory; then write. Add optional `sourceTripId` to local visit records and a nullable `source_trip_id text` remote column. Use the stable pair `sourceTripId + placeId` for idempotency. Do not rely on current timestamps for deduplication.

- [ ] **Step 4: Synchronize after local completion**

For authenticated users call existing `appDataService.addVisit()` or a batch-safe equivalent, followed by `cloudSyncService.pushTripGraph()`. Return partial sync failures in `TripCompletionResult` while preserving local completion.

- [ ] **Step 5: Add visible UI feedback**

`TripDetailView` must show loading, success with footprint count, partial warning and failure states. Disable repeated clicks while running. Do not use an empty catch.

- [ ] **Step 6: Run tests and build**

```bash
npx vitest run src/services/tripCompletionService.test.ts src/services/tripService.test.ts src/services/appDataService.test.ts
npm run build
```

- [ ] **Step 7: Commit**

```bash
git add src/services/tripCompletionService.ts src/services/tripCompletionService.test.ts src/services/tripService.ts src/services/storageService.ts src/components/trip/TripDetailView.tsx src/types/user.ts supabase/migrations/202608110003_visit_source_trip.sql
git commit -m "fix: create footprints when trips complete"
```

## Task 6: Build the Explore Map and Search Result Workbench

**Files:**
- Create: `src/services/amapBrowserService.ts`
- Create: `src/components/explore/ExploreMapPanel.tsx`
- Create: `src/components/explore/ExploreResultsPanel.tsx`
- Modify: `src/components/map/RouteMap.tsx`
- Modify: `src/pages/ExplorePage.tsx`
- Create: `src/services/placeService.test.ts`
- Create: `src/services/poiSearchService.test.ts`
- Test: `tests/e2e/agent-console.spec.ts` in Task 10

**Interfaces:**
- Produces: `loadAmapBrowserApi(): Promise<AMapApi>` shared loader.
- Consumes: existing `placeService`, `poiSearchService`, `appDataService.getVisits()`.

- [ ] **Step 1: Add a search contract regression test**

Assert `故宫` returns a curated/reviewed place first with valid coordinates and source metadata. Assert raw OSM candidates remain marked unreviewed and cannot silently become curated.

- [ ] **Step 2: Extract the shared AMap loader**

Move only loader responsibility out of `RouteMap`; preserve existing API Key/security-code behavior. Do not expose Web Service secrets in the browser.

- [ ] **Step 3: Implement ExploreMapPanel**

Desktop behavior:

- map occupies the main pane;
- selected candidate is centered and marked;
- curated, OSM candidate and visited markers have distinct styles;
- visited markers use avatar/visited badge;
- missing Key or loader failure shows the same searchable result list and OSM attribution.

The component must destroy map/listeners on unmount.

- [ ] **Step 4: Implement ExploreResultsPanel**

Show name, district, source, review status, recommendation summary, “查看详情” and “以此规划”. Search result selection updates the map. “以此规划” navigates to `/app?destination=<encoded name>`.

- [ ] **Step 5: Rebuild ExplorePage layout without deleting InspirationFeed**

Keep the inspiration and footprint content accessible. Add a top-level “地图探索” tab and make it the default required experience. Desktop uses map + right panel; below `lg`, use explicit “地图/结果” tabs.

- [ ] **Step 6: Run tests and build**

```bash
npx vitest run src/services/placeService.test.ts src/services/poiSearchService.test.ts
npm run build
```

- [ ] **Step 7: Commit**

```bash
git add src/services/amapBrowserService.ts src/components/explore/ExploreMapPanel.tsx src/components/explore/ExploreResultsPanel.tsx src/components/map/RouteMap.tsx src/pages/ExplorePage.tsx src/services/placeService.test.ts src/services/poiSearchService.test.ts
git commit -m "feat: add searchable explore map workbench"
```

## Task 7: Wire Link Attachments into Chat

**Files:**
- Modify: `src/services/attachmentService.ts`
- Modify: `src/services/attachmentService.test.ts`
- Modify: `src/components/agent/ChatComposer.tsx`
- Modify: `src/components/agent/TravelChat.tsx`

**Interfaces:**
- Produces: `extractHttpUrls(text: string): string[]` or equivalent deterministic helper.
- Consumes: existing `attachmentService.processLink(url, conversationId)`.

- [ ] **Step 1: Write failing URL tests**

Cover a normal HTTPS link, `xhslink.com`, duplicate URLs, malformed URLs and plain text. Assert restricted platforms return a saved-reference summary and never return scraped body text.

- [ ] **Step 2: Verify RED**

```bash
npx vitest run src/services/attachmentService.test.ts
```

- [ ] **Step 3: Add explicit link attachment interaction**

When text contains URLs, show detected URL chips and a “保存为参考链接” action before sending. Process links using the real conversation id; `TravelChat` must pass `conversation.id` to `ChatComposer` instead of using `conv-default`.

- [ ] **Step 4: Display attachment state**

Render `processing`, `ready`, `unsupported`, `error`; failed link processing remains visible and is not included in message attachment ids. The user can remove a link attachment.

- [ ] **Step 5: Run tests and build**

```bash
npx vitest run src/services/attachmentService.test.ts
npm run build
```

- [ ] **Step 6: Commit**

```bash
git add src/services/attachmentService.ts src/services/attachmentService.test.ts src/components/agent/ChatComposer.tsx src/components/agent/TravelChat.tsx
git commit -m "feat: connect reference links to chat attachments"
```

## Task 8: Correct Cancellation, Timeout, and Fallback Semantics

**Files:**
- Modify: `src/services/agentRuntimeService.ts`
- Modify: `src/services/agentRuntimeService.test.ts`
- Modify: `src/services/deterministicAgentRuntime.ts`
- Modify: `src/components/agent/TravelChat.tsx`

**Interfaces:**
- Produces: `AgentCancelledError` and a signal-aware fallback runtime.

- [ ] **Step 1: Write failing cancellation tests**

Mock a pending fetch and assert:

```ts
await expect(runPromise).rejects.toBeInstanceOf(AgentCancelledError);
expect(fallbackRuntime.run).not.toHaveBeenCalled();
```

Add a fake-timer timeout test that expects fallback after 15 seconds. Add a network-error test that expects fallback exactly once.

- [ ] **Step 2: Verify RED**

```bash
npx vitest run src/services/agentRuntimeService.test.ts
```

- [ ] **Step 3: Combine timeout and caller signals**

Use `AbortSignal.any([options.signal, AbortSignal.timeout(15000)])` where supported, with a small compatibility helper otherwise. Track whether the caller signal or timeout caused abort.

- [ ] **Step 4: Make fallback signal-aware**

Extend the runtime interface so deterministic stages check `signal.aborted` before and after awaited tool calls. User cancellation throws `AgentCancelledError`; timeout/network/schema failures enter fallback with a visible fallback event.

- [ ] **Step 5: Update TravelChat behavior**

On cancellation, do not add assistant failure text. On real failure, add the existing readable error. Keep one in-flight run token so a late result from an obsolete run cannot append a message.

- [ ] **Step 6: Run tests and build**

```bash
npx vitest run src/services/agentRuntimeService.test.ts
npm run build
```

- [ ] **Step 7: Commit**

```bash
git add src/services/agentRuntimeService.ts src/services/agentRuntimeService.test.ts src/services/deterministicAgentRuntime.ts src/components/agent/TravelChat.tsx
git commit -m "fix: distinguish agent cancellation and fallback"
```

## Task 9: Repair Sidebar and Responsive Conversation History

**Files:**
- Modify: `src/components/layout/ConsoleSidebar.tsx`
- Create: `src/components/agent/ConversationHistoryDrawer.tsx`
- Modify: `src/pages/ConsoleHomePage.tsx`
- Modify: `src/components/agent/ConversationHistory.tsx`
- Test: `tests/e2e/agent-console.spec.ts` in Task 10

**Interfaces:**
- Consumes: existing ConversationHistory callbacks.
- Produces: one desktop panel and one `lg`-below drawer using the same data/actions.

- [ ] **Step 1: Fix the collapsed header geometry**

Keep the 80px rail if it fits the design. Use one of these exact valid layouts:

- brand icon centered; toggle absolutely positioned on the right rail edge; or
- brand icon in the first row and toggle in a separate centered row.

Do not keep `justify-between` with 40px + 28px inside the 56px content width. Both click targets must be at least 44×44 and have title/aria-label.

- [ ] **Step 2: Add the history drawer**

At `< lg`, show a “历史规划” button in the chat header. Drawer requirements:

- focus moves to drawer on open and returns to trigger on close;
- Escape and backdrop close it;
- close button is always visible;
- new/select/rename/delete use the same callbacks as desktop;
- selecting a conversation closes the drawer.

- [ ] **Step 3: Preserve desktop behavior**

At `lg` and above retain the right history panel. Do not render both interactive copies to assistive technology simultaneously.

- [ ] **Step 4: Build and manually inspect four widths**

```bash
npm run build
```

Inspect 390×844, 768×1024, 1280×720, 1440×900. Expected: no overlap, no horizontal scroll, history accessible at every size.

- [ ] **Step 5: Commit**

```bash
git add src/components/layout/ConsoleSidebar.tsx src/components/agent/ConversationHistoryDrawer.tsx src/pages/ConsoleHomePage.tsx src/components/agent/ConversationHistory.tsx
git commit -m "fix: repair collapsed nav and responsive history"
```

## Task 10: Make Service Health Claims Truthful

**Files:**
- Create: `src/services/serviceProbeService.ts`
- Create: `src/services/serviceProbeService.test.ts`
- Modify: `src/components/settings/ServiceHealthBoard.tsx`
- Modify: `src/services/serviceHealthService.ts`
- Create: `src/services/serviceHealthService.test.ts`

**Interfaces:**
- Produces: `probeServices(): Promise<ServiceProbe[]>`.

- [ ] **Step 1: Write failing status tests**

Assert that environment variable presence alone returns `unknown` or `configured`, not `ready`. Assert a successful safe probe returns `ready`; failed probe returns `degraded`; missing config returns `not_configured`.

- [ ] **Step 2: Verify RED**

```bash
npx vitest run src/services/serviceProbeService.test.ts
```

- [ ] **Step 3: Implement safe probes or honest configuration state**

Supabase 使用 `auth.getSession()` 和一个只读轻量查询验证 SDK 连接。高德、LLM、搜索代理当前没有统一安全 health 契约，因此配置存在时返回 `unknown` 并显示“已配置，尚未实时探活”，不显示“服务就绪”或“实时运行监测”。Never call AMap Web Service directly with a private server key from the browser.

- [ ] **Step 4: Add loading and degraded states**

Settings must show `checking`, `ready`, `degraded`, `not_configured`, `unknown` with readable explanations and the actual fallback in use.

- [ ] **Step 5: Run tests and build**

```bash
npx vitest run src/services/serviceProbeService.test.ts src/services/serviceHealthService.test.ts
npm run build
```

- [ ] **Step 6: Commit**

```bash
git add src/services/serviceProbeService.ts src/services/serviceProbeService.test.ts src/services/serviceHealthService.test.ts src/components/settings/ServiceHealthBoard.tsx src/services/serviceHealthService.ts
git commit -m "fix: report truthful service readiness"
```

## Task 11: Add Real Browser E2E and Responsive Evidence

**Files:**
- Create: `playwright.config.ts`
- Create: `tests/e2e/agent-console.spec.ts`
- Create: `scripts/capture-agent-console-screenshots.mjs`
- Modify: `package.json`
- Modify: `package-lock.json`
- Modify: `scripts/harness-check.mjs`
- Create: `docs/acceptance/agent-console-remediation-checklist.md`

**Interfaces:**
- Produces: `npm run test:agent-console`.
- Produces: screenshots under `docs/acceptance/screenshots/agent-console/`.

- [ ] **Step 1: Install Playwright and add scripts**

```bash
npm install --save-dev @playwright/test
npx playwright install chromium
```

Add:

```json
{
  "scripts": {
    "test:agent-console": "playwright test tests/e2e/agent-console.spec.ts",
    "screenshots:agent-console": "node scripts/capture-agent-console-screenshots.mjs"
  }
}
```

- [ ] **Step 2: Configure preview-backed tests**

`playwright.config.ts` starts `npm run preview -- --port 4173`, uses `http://127.0.0.1:4173`, captures screenshot/trace on failure, and runs Chromium. Do not depend on an already-running developer server.

- [ ] **Step 3: Implement the required browser cases**

The spec must cover:

- collapse/expand and bounding boxes do not intersect;
- generate guide, refresh, structured card remains;
- two guide histories retain different destinations;
- paste reference link and upload a small fixture;
- stop a delayed run and assert no fallback assistant reply appears;
- save trip, tick items, complete trip, explore shows visited marker;
- search “北京故宫” and select a result;
- open history at 390 and 768;
- no-Key mode completes a rules plan with truthful source;
- page console contains no error or unhandled rejection.

Use deterministic test hooks or route interception only to simulate delay/failure. Do not alter production behavior to satisfy tests.

- [ ] **Step 4: Add four screenshot captures**

Capture at minimum:

- `home-1440x900.png`;
- `console-1280x720.png`;
- `explore-768x1024.png`;
- `console-390x844.png`.

Also capture the completed-trip footprint and collapsed sidebar states. Each file path must be written into the checklist.

- [ ] **Step 5: Make harness check the new contract**

Harness should verify that `test:agent-console` exists, the Playwright spec exists, and the acceptance checklist names all required screenshots. Harness does not replace executing Playwright.

- [ ] **Step 6: Run browser verification**

```bash
npm run build
npm run test:agent-console
npm run screenshots:agent-console
```

Expected: all browser tests PASS and screenshot files exist.

- [ ] **Step 7: Commit**

```bash
git add playwright.config.ts tests/e2e/agent-console.spec.ts scripts/capture-agent-console-screenshots.mjs scripts/harness-check.mjs package.json package-lock.json docs/acceptance/agent-console-remediation-checklist.md docs/acceptance/screenshots/agent-console
git commit -m "test: add agent console browser acceptance"
```

## Task 12: Run Final Verification and Rewrite Acceptance Truthfully

**Files:**
- Modify: `docs/acceptance/agent-console-final-acceptance.md`
- Modify: `docs/acceptance/agent-console-remediation-checklist.md`
- Create: `docs/acceptance/agent-console-known-limitations.md`

**Interfaces:**
- Consumes: all earlier Task outputs and evidence.
- Produces: final, evidence-backed handoff.

- [ ] **Step 1: Run the complete fresh suite**

```bash
npm run harness
npm test
npm run build
npm audit --audit-level=high
npm run verify:live
npm run test:agent-console
npm run screenshots:agent-console
```

Record exit codes, test counts, POI counts, provider names without credentials, and screenshot paths.

- [ ] **Step 2: Verify the production bundle contains no secrets**

Search `src`, `dist`, documentation examples and tracked files for real key values or obvious secret patterns. Do not print any matched secret; report only file path and sanitized variable name if one is found. A real secret is a stop condition and must not be committed.

- [ ] **Step 3: Check the git scope**

```bash
git status --short
git diff --name-status HEAD~12..HEAD
```

Expected: remediation commits do not include the pre-existing unrelated deletions or untracked temp directories.

- [ ] **Step 4: Rewrite the acceptance report from evidence**

The report must distinguish:

- automated unit/static evidence;
- live-provider evidence;
- browser-path evidence;
- production configuration state;
- objective limitations.

Do not write “未遗留任何问题” or `Production Ready` unless every requirement in the design document is evidenced. If any P0/P1 remains, state `Acceptance Failed` and name it.

- [ ] **Step 5: Commit documentation only**

```bash
git add docs/acceptance/agent-console-final-acceptance.md docs/acceptance/agent-console-remediation-checklist.md docs/acceptance/agent-console-known-limitations.md
git commit -m "docs: record agent console remediation acceptance"
```

## Final Completion Definition

The implementation is complete only when:

- no hard-coded guide fact is presented as real AMap/AI data;
- guide history survives refresh and each message retains its own PlanSession;
- authenticated conversation/message/attachment/trip/item writes satisfy RLS and recover after re-login;
- completing a trip creates idempotent footprints shown in Explore;
- Explore contains an interactive map or a truthful usable list fallback;
- URL attachments are visible and compliant;
- user cancellation never triggers a later fallback reply;
- sidebar controls do not overlap and history is reachable at every required viewport;
- service status wording matches actual probes;
- the full command suite and real browser E2E pass;
- responsive screenshots and an evidence-backed acceptance report exist;
- no unrelated dirty-worktree changes are staged or committed.
