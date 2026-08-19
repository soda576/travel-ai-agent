# 探索 Marker、独立规划会话与上线验收实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让探索搜索结果以真实地点 Pin 与列表双向联动，“以此规划”原子创建独立渐进式会话，并修正 Supabase 状态、足迹日历和线上 V2 验收/部署的剩余缺口。

**Architecture:** 保留现有 React/Vite/Supabase/高德架构，以纯映射函数管理 Marker 资格和视图状态，以独立 handoff service 创建会话图，以异步健康探测替代环境变量冒充实时状态。数据库凭据、migration 与 Edge Function 部署严格分离：本功能不新增 schema，只读核对 migration，重点部署 `travel-agent` V2 并以严格协议验收。

**Tech Stack:** React 19、TypeScript 5.9、Vite 8、React Router 7、Lucide React、Vitest、Playwright、Supabase Auth/Postgres/Edge Functions、高德 JS API。

## Global Constraints

- 开始前执行 `git status --short --branch`，保留当前 worktree 和主工作区所有既有改动。
- 禁止 `git reset --hard`、禁止覆盖无关文件、禁止删除其他 worktree；只清理由本轮产生的临时产物和废弃代码。
- 每项功能先写最小可失败测试并确认失败，再写最小实现。
- 只有真实有限坐标且来源不是 `mock`/`estimated` 的地点可以进入地图 Marker 和高德服务。
- “以此规划”必须创建新会话；不得覆盖、删除、追加到旧会话。
- 最终确认前不得调用 `/travel-agent` 攻略生成链路。
- `apikey.txt` 和环境文件仅用于安全认证，不得读取后打印、复制到源码、提交 Git 或出现在测试快照中。
- 本计划不创建数据库 migration，不无差别执行 `db push`；仅在只读检查证明存在明确未应用 migration 时停止并报告，等待单独授权。
- 浏览器配置缺失或服务失败时必须显示诚实降级，不得创建 mock Marker、假路线或假服务健康状态。
- 外部部署失败不得用本地 fixture 或 HTTP 200 冒充线上 V2 通过。

---

## File Responsibility Map

- `src/services/exploreMarkerService.ts`：Marker 资格过滤、上限和选中视图模型的纯函数。
- `src/components/explore/ExploreMapPanel.tsx`：单一高德地图实例、Marker 增量更新、选中标签、视野调整和地图侧选择。
- `src/components/explore/ExploreResultsPanel.tsx`：结果卡片选中态、滚动定位和规划按钮忙碌/错误反馈。
- `src/services/explorePlanningHandoffService.ts`：原子创建新 conversation、首条用户消息、PlanningState 和第一张问题消息。
- `src/pages/ExplorePage.tsx`：协调搜索、地图/列表选中态和 handoff 后按 conversation ID 导航。
- `src/pages/ConsoleHomePage.tsx`：conversation ID 优先恢复；官网 destination 入口也只初始化新会话。
- `src/services/serviceHealthProbeService.ts`：对公开 Supabase/Auth/Functions 地址执行超时受控的真实健康探测。
- `src/components/settings/ServiceHealthBoard.tsx`、`src/pages/SettingsPage.tsx`：区分“已配置”“探测成功”“游客未登录”和“本地降级”。
- `src/index.css`、`src/pages/FootprintPage.tsx`：修复足迹日历标题和窄侧栏排版。
- `scripts/verify-live-api-chain.mjs`：严格验证 `agent-turn.v2`、详细攻略、审计、Verifier 和真实地图状态。
- `tests/e2e/agent-console.spec.ts`：探索 Marker、独立会话、刷新幂等、健康文案和日历视觉回归。

---

### Task 1: 固化探索 Marker 与新会话失败契约

**Files:**
- Create: `src/services/exploreMarkerService.test.ts`
- Create: `src/services/explorePlanningHandoffService.test.ts`
- Modify: `tests/e2e/agent-console.spec.ts`

**Interfaces:**
- Consumes: `Place`, `Conversation`, `advanceClarification` 和现有 localStorage conversation/message keys。
- Produces: 后续实现必须满足的 Marker 视图模型、handoff 原子性和端到端行为。

- [ ] **Step 1: 写 Marker 资格失败测试**

在 `exploreMarkerService.test.ts` 构造四个地点：真实精选坐标、真实高德候选、`verificationSource: "estimated"`、缺少坐标。断言计划接口：

```ts
expect(buildExploreMarkerModels(places, "forbidden-city", new Set(), 30)).toEqual([
  expect.objectContaining({ placeId: "forbidden-city", selected: true, label: "故宫博物院" }),
  expect.objectContaining({ placeId: "amap-tiananmen", selected: false }),
]);
```

并断言估算/缺坐标地点被排除、输入 40 个有效地点时最多返回 30 个。

- [ ] **Step 2: 写独立会话失败测试**

在 `explorePlanningHandoffService.test.ts` 预置一个带消息的旧会话，调用：

```ts
const result = startExplorePlanning({ place: forbiddenCity, cityId: "beijing" });
```

断言：新旧 ID 不同；旧会话和旧消息完全不变；新会话标题为“故宫博物院”；新会话消息依次为用户“我想去故宫博物院”和 assistant 人数问题；`planningState.destinationCandidateId`、`destinationPoint.source` 正确；没有 Agent run 或 guide 消息。

- [ ] **Step 3: 写回滚失败测试**

通过依赖注入的 `conversationStore` 在写 assistant message 时抛错，断言 handoff 抛出 `ExplorePlanningHandoffError`，且新 conversation 和本轮用户消息均已清除，旧会话仍存在。

- [ ] **Step 4: 写 Playwright 失败路径**

扩展 `agent-console.spec.ts`：预置旧会话；安装可控的 `window.AMap` fixture；搜索“故宫”；断言 Marker 数、选中名称标签；点击另一 Marker 后对应结果卡 `aria-selected=true`；点击“以此规划”后 URL 使用新 conversation ID，显示首条目的地消息和人数问题；刷新后 conversation 数不增加；`/travel-agent` 调用次数仍为 0。

- [ ] **Step 5: 运行测试并记录预期失败**

Run:

```bash
npm test -- src/services/exploreMarkerService.test.ts src/services/explorePlanningHandoffService.test.ts
npm run test:agent-console
```

Expected: FAIL，原因分别是新 service 尚不存在、现有 Marker 不支持选中映射、现有按钮仍导航到 `destination` 并复用历史会话。

- [ ] **Step 6: 提交测试契约**

```bash
git add src/services/exploreMarkerService.test.ts src/services/explorePlanningHandoffService.test.ts tests/e2e/agent-console.spec.ts
git commit -m "test: cover explore planning handoff"
```

---

### Task 2: 实现真实 Marker 视图模型与地图生命周期

**Files:**
- Create: `src/services/exploreMarkerService.ts`
- Modify: `src/services/amapBrowserService.ts`
- Modify: `src/components/explore/ExploreMapPanel.tsx`
- Modify: `src/components/explore/ExploreResultsPanel.tsx`

**Interfaces:**
- Consumes: `Place[]`、`selectedPlaceId`、高德 `Map`/`Marker`。
- Produces: `buildExploreMarkerModels(places, selectedPlaceId, limit): ExploreMarkerModel[]`，以及列表/地图双向 `onSelectPlace(place)`。

- [ ] **Step 1: 实现纯 Marker 模型**

定义：

```ts
export type ExploreMarkerModel = {
  placeId: string;
  place: Place;
  position: [number, number];
  selected: boolean;
  visited: boolean;
  label?: string;
};

export function isMapEligiblePlace(place: Place): boolean;
export function buildExploreMarkerModels(
  places: Place[],
  selectedPlaceId?: string,
  visitedIds?: ReadonlySet<string>,
  limit?: number,
): ExploreMarkerModel[];
```

`isMapEligiblePlace` 要求 `lat/lng` 有限，并拒绝 `verificationSource` 归一化后包含 `mock` 或 `estimated` 的地点；默认 `limit=30`。

- [ ] **Step 2: 扩充最小高德类型契约**

在 `amapBrowserService.ts` 为现有类型增加实际使用的方法：`AMapInstance.setFitView(markers)`、`AMapMarker.setContent`、`setLabel`、`setzIndex`、`getExtData`，以及 Marker options 的可读类型。不新增第三方地图 SDK 包。

- [ ] **Step 3: 使用 Lucide 生成可识别地点 Pin**

在 `ExploreMapPanel` 内使用 `lucide-react` 的 `MapPin` 通过 React DOM 节点作为 Marker content；普通地点使用紧凑 Pin，选中地点使用更大的旅行蓝 Pin并显示文本标签。不要手写 SVG、CSS 三角形或第三方图片 URL。

- [ ] **Step 4: 保持单一地图实例并增量更新 Marker**

地图初始化 effect 只依赖城市和配置；地点变化时清理旧 Marker 并重建 Marker map，但不 destroy 高德地图。保存 `Map<string, AMapMarker>`；搜索结果改变后多点调用 `setFitView`，单点调用 `setCenter` + `setZoom(15)`。

- [ ] **Step 5: 实现选中联动**

选中 ID 改变时更新旧/新 Marker 的 content、label、zIndex；点击 Marker 调用 `onSelectPlace(place)`。结果卡添加 `data-testid="explore-result-<id>"`、`aria-selected` 和 ref；外部选中变化时调用 `scrollIntoView({ block: "nearest" })`。

- [ ] **Step 6: 保持诚实降级**

无 Key、脚本错误或有效 Marker 为 0 时分别显示准确文案；仍允许列表中的已核验地点进入规划。不得回退到城市中心假 Marker。

- [ ] **Step 7: 运行 Marker 测试与构建**

```bash
npm test -- src/services/exploreMarkerService.test.ts
npm run build
```

Expected: PASS；TypeScript 不出现高德契约错误。

- [ ] **Step 8: 提交 Marker 实现**

```bash
git add src/services/exploreMarkerService.ts src/services/amapBrowserService.ts src/components/explore/ExploreMapPanel.tsx src/components/explore/ExploreResultsPanel.tsx
git commit -m "feat: add interactive explore markers"
```

---

### Task 3: 原子创建独立渐进式规划会话

**Files:**
- Create: `src/services/explorePlanningHandoffService.ts`
- Modify: `src/services/conversationService.ts`
- Modify: `src/pages/ExplorePage.tsx`
- Modify: `src/pages/ConsoleHomePage.tsx`
- Modify: `src/components/explore/ExploreResultsPanel.tsx`

**Interfaces:**
- Consumes: `advanceClarification(request)`、`conversationService`、`Place`。
- Produces: `startExplorePlanning(input): ExplorePlanningHandoffResult`；`conversationService.removeMessage(id)` 或 `rollbackConversationGraph(conversationId)`。

- [ ] **Step 1: 增加最小回滚能力**

在 `conversationService` 新增：

```ts
removeMessage(id: string): boolean;
rollbackConversationGraph(conversationId: string): void;
```

仅删除给定 conversation 及其 messages；不得触碰其他会话、行程或 Agent run。该方法用于同一同步事务失败，不作为用户可见删除入口。

- [ ] **Step 2: 实现 handoff service**

`startExplorePlanning` 执行顺序固定为：创建标题为地点名的新会话 → 写用户消息 → 用 `action: { type: "message", text }` 调用 `advanceClarification` → 更新 PlanningState/currentStep → 写 assistant question。若地点有合格真实坐标，在 reducer 结果上保留：

```ts
destinationCandidateId: place.id,
destinationPoint: { lat: place.lat, lng: place.lng, source: "amap" }
```

只有 `verificationSource`/ID 能证明高德来源时才写入 `destinationPoint` 且 source 为 `amap`；精选 seed 的坐标若不能证明来自高德，可用于探索地图展示，但此处不写入路线起终点，留给后续 POI 核验补齐。任一步抛错调用 `rollbackConversationGraph` 并抛出结构化错误。

- [ ] **Step 3: 将 ExplorePage 改为按 ID 导航**

`onStartPlan` 调用 service，成功后 `navigate(`/app?conversation=${encodeURIComponent(id)}`)`；创建期间按钮 disabled 并显示“正在创建规划”；失败时在探索页显示 `role="alert"`，不导航。

- [ ] **Step 4: 收紧 ConsoleHomePage 入口语义**

当 URL 有 `conversation` 时只恢复该会话。对于官网仍传入的 `destination`：先创建空的新 conversation 并把 ID 写回 URL，再由 `TravelChat` 发送一次；绝不向已有 messages 的会话追加 initialQuery。完成后移除 `destination` 参数，刷新不能重复初始化。

- [ ] **Step 5: 后台同步但不阻断本地成功**

handoff 完成本地写入后调用现有 `cloudSyncService.pushConversationGraph(newId)`；失败只记录可观察的“本机已保存，稍后同步”状态，不回滚已成功本地会话。

- [ ] **Step 6: 运行 service 与 E2E 测试**

```bash
npm test -- src/services/explorePlanningHandoffService.test.ts src/services/conversationService.test.ts
npm run test:agent-console
```

Expected: PASS；确认前 travel-agent hit count 为 0；刷新不新增第二个会话。

- [ ] **Step 7: 提交独立会话实现**

```bash
git add src/services/explorePlanningHandoffService.ts src/services/conversationService.ts src/pages/ExplorePage.tsx src/pages/ConsoleHomePage.tsx src/components/explore/ExploreResultsPanel.tsx
git commit -m "feat: start new plans from explore"
```

---

### Task 4: 修复 Supabase 状态误导并增加真实探测

**Files:**
- Create: `src/services/serviceHealthProbeService.ts`
- Create: `src/services/serviceHealthProbeService.test.ts`
- Modify: `src/components/settings/ServiceHealthBoard.tsx`
- Modify: `src/pages/SettingsPage.tsx`
- Modify: `src/services/serviceHealthService.ts`

**Interfaces:**
- Consumes: 公开 `VITE_SUPABASE_URL`、anon key 和 Functions base；不消费数据库密码。
- Produces: `probeServiceHealth(fetchImpl?, timeoutMs?): Promise<ServiceHealthSnapshot>`。

- [ ] **Step 1: 写失败测试**

覆盖四种状态：未配置=`not_configured`；Auth Health 200 且 REST `places?limit=0` 200=`reachable`；超时=`unreachable`；Supabase 可达但用户无 session 时仍为 `reachable` 且 `authenticated=false`。断言绝不把 Key 或 URL放入返回 detail。

- [ ] **Step 2: 实现超时受控健康探测**

使用 `AbortSignal.timeout` 并行请求公开 Auth Health 和最小 REST 查询；函数网关可用性使用轻量允许的方法或现有无副作用 endpoint。状态模型区分 `not_configured | checking | reachable | degraded | unreachable`，不把环境变量存在等同于在线。

- [ ] **Step 3: 修正文案**

设置页用户卡改为“当前为游客会话 · Supabase 已连接时登录后同步”，不再写容易被理解为缺少 Supabase 的“未登录本地体验”。标题“实时运行监测”只在实际探测完成后使用；探测前写“正在检查”，失败写具体降级。

- [ ] **Step 4: 保持配置与运行状态双层信息**

卡片同时显示“已配置/未配置”和“在线/不可达/降级”，让域名白名单或网络失败不会继续显示“服务就绪”。游客未登录只是 auth 状态，不改变 Supabase 服务在线状态。

- [ ] **Step 5: 运行测试**

```bash
npm test -- src/services/serviceHealthProbeService.test.ts src/services/supabaseClient.test.ts
npm run build
```

Expected: PASS。

- [ ] **Step 6: 提交健康状态修复**

```bash
git add src/services/serviceHealthProbeService.ts src/services/serviceHealthProbeService.test.ts src/services/serviceHealthService.ts src/components/settings/ServiceHealthBoard.tsx src/pages/SettingsPage.tsx
git commit -m "fix: report live service health accurately"
```

---

### Task 5: 修复足迹日历视觉排版

**Files:**
- Modify: `src/index.css`
- Modify: `src/pages/FootprintPage.tsx`
- Modify: `tests/e2e/agent-console.spec.ts`

**Interfaces:**
- Consumes: 现有 `buildMonthCalendar` 和日期筛选行为。
- Produces: 390、768、1280、1440 下不竖排、不溢出的日历标题/控件。

- [ ] **Step 1: 增加视觉结构失败断言**

在 footprint E2E 的 1280 和 390 视口读取“日历视图”标题 bounding box，断言宽度足以容纳四个中文字符且高度不超过两行；断言 calendar panel 没有横向溢出，月份切换按钮和所有有效日期仍可见。

- [ ] **Step 2: 运行并观察当前竖排失败**

```bash
npm run test:agent-console -- --grep "footprint calendar"
```

Expected: FAIL，1280 当前窄侧栏把标题逐字挤成竖排。

- [ ] **Step 3: 修改布局**

让 `.footprint-calendar-heading` 在窄容器使用纵向两行：第一行完整“不换字”的标题，第二行月份与切换按钮；为标题设置 `white-space: nowrap`，控件使用 `min-width: 0` 和固定按钮尺寸。不要缩小到低于可读字号。

- [ ] **Step 4: 验证日期逻辑未回归**

断言真实月份天数、月份切换、有效日期筛选和清除筛选继续通过。

- [ ] **Step 5: 提交日历修复**

```bash
git add src/index.css src/pages/FootprintPage.tsx tests/e2e/agent-console.spec.ts
git commit -m "fix: keep footprint calendar readable"
```

---

### Task 6: 收紧线上 V2 验收，禁止旧协议冒充通过

**Files:**
- Modify: `scripts/verify-live-api-chain.test.mjs`
- Modify: `scripts/verify-live-api-chain.mjs`

**Interfaces:**
- Consumes: `/travel-agent` NDJSON result。
- Produces: 严格 `hasPassedLiveVerification(report)`。

- [ ] **Step 1: 写旧协议拒绝测试**

把 `validReport()` 补全为 V2 字段，并新增每个字段单独缺失都失败的表驱动测试：

```js
version: "agent-turn.v2",
kind: "guide",
hasDetailedGuide: true,
verificationOk: true,
hasSourceAudit: true,
mapState: "live",
```

另测 `mapState: "unavailable"` 仅在报告包含诚实地图降级原因时可通过；`estimated` 永远不能作为完整 live provider 通过。

- [ ] **Step 2: 运行并确认现有误判**

```bash
npm test -- scripts/verify-live-api-chain.test.mjs
```

Expected: FAIL，当前旧 response 只凭 provider/generationSource 就被判为 full ready。

- [ ] **Step 3: 扩充报告并收紧谓词**

从 result 提取 `hasSourceAudit`、`mapReason`；要求 V2 version/kind、详细攻略、Verifier ok、非空来源审计、DeepSeek AI 来源，以及 `mapState === "live"` 或明确可解释的 unavailable。保留 `basicFallbackReady` 与 `fullProviderReady` 分层。

- [ ] **Step 4: 验证旧线上版本现在诚实失败**

```bash
TRAVEL_ENV_FILE=/Users/soda/Code/travel/.env.local npm run verify:live
```

Expected before deployment: exit 1，报告 basic provider 可用但 V2 full provider 未通过。

- [ ] **Step 5: 提交验收修复**

```bash
git add scripts/verify-live-api-chain.mjs scripts/verify-live-api-chain.test.mjs
git commit -m "test: require live travel agent v2"
```

---

### Task 7: 只读核对 Supabase 并部署新版 Edge Function

**Files:**
- Modify only if deployment evidence exposes a real code defect: `supabase/functions/travel-agent/**`
- Do not create or modify: `supabase/migrations/**`
- Create: `docs/acceptance/2026-08-13-final-live-deployment.md`

**Interfaces:**
- Consumes: 已有安全凭据、项目 ref、仓库中的 V2 function。
- Produces: 远端 `travel-agent` V2 和不含秘密的部署证据。

- [ ] **Step 1: 安全检查 CLI 与凭据字段**

先执行 `command -v supabase` 和项目 link 状态检查。若需从 `apikey.txt` 读取字段，只判断字段是否存在并通过隐藏环境变量传给 CLI；禁止 `cat`、`echo`、shell trace 或任何会打印值的命令。不得生成或重置数据库密码。

- [ ] **Step 2: 只读核对 migration**

运行 `supabase migration list --linked`。若 CLI 可用，再运行 `supabase db push --dry-run`。保存的报告只写 migration 名称和“已应用/待应用”，不写连接串。当前 REST 已确认目标表全部 200；若 dry-run 发现未应用 migration，不执行正式 push，停止数据库步骤并报告差异。

- [ ] **Step 3: 验证本地 V2 function 测试**

```bash
npm test -- supabase/functions/travel-agent
npm run build
```

Expected: PASS。

- [ ] **Step 4: 仅部署 travel-agent**

在 link 已确认且无需数据库变更时执行：

```bash
supabase functions deploy travel-agent --project-ref "$SUPABASE_PROJECT_REF"
```

不得部署无关函数，不得修改 secrets；若 CLI 安装、认证或网络失败，如实记录 blocker，继续完成本地验收。

- [ ] **Step 5: 运行严格 live verification**

```bash
TRAVEL_ENV_FILE=/Users/soda/Code/travel/.env.local npm run verify:live
```

Expected after successful deployment: `version=agent-turn.v2`、`kind=guide`、`hasDetailedGuide=true`、`verificationOk=true`、sourceAudit 非空，且地图为真实 live 或带明确原因的 unavailable；`estimated` 不通过。

- [ ] **Step 6: 写无秘密部署记录**

记录 CLI/version、migration 只读结论、部署时间、函数版本字段和验证状态。任何 ref、URL、Key、密码均用“已配置/未配置”表示，不写实际值。

- [ ] **Step 7: 提交部署记录**

```bash
git add docs/acceptance/2026-08-13-final-live-deployment.md
git commit -m "docs: record travel agent v2 deployment"
```

---

### Task 8: 完整回归、浏览器验收与本轮清理

**Files:**
- Modify: `docs/acceptance/2026-08-13-progressive-agent-v2-audit.md`
- Create: `docs/acceptance/screenshots/final-explore-handoff-2026-08-13/`
- Modify only when failing evidence requires it: files touched in Tasks 1–7

**Interfaces:**
- Consumes: 全部实现、真实供应商配置和现有脏工作区。
- Produces: 可复核的命令摘要、人工路径、四档截图和客观 blocker。

- [ ] **Step 1: 运行完整命令**

依次运行：

```bash
npm run harness
npm test
npm run test:agent-console
npm run test:e2e
TRAVEL_ENV_FILE=/Users/soda/Code/travel/.env.local npm run build
TRAVEL_ENV_FILE=/Users/soda/Code/travel/.env.local npm run verify:live
npm audit --audit-level=high
git diff --check
```

逐项记录退出码和测试数量，不用早期结果代替本轮结果。

- [ ] **Step 2: 人工浏览器路径**

在真实配置预览完成：探索搜索“故宫” → Marker/列表双向选择 → “以此规划” → 新 conversation → 自动出现“我想去故宫博物院”与人数问题 → 刷新恢复 → 返回旧会话验证未污染。再检查设置页真实 Supabase 状态和足迹日历。

- [ ] **Step 3: 响应式截图**

保存并检查 390×844、768×1024、1280×720、1440×900 的探索结果/Marker、新会话首问、设置状态和足迹日历。拒绝加载中、裁切、空白或错误窗口截图。

- [ ] **Step 4: 可访问性检查**

确认 Marker 有等价的可键盘结果卡，选中态有 `aria-selected`，规划错误使用 `role=alert`，动态健康状态使用克制的 `aria-live=polite`，四档无横向溢出。截图不能证明屏幕阅读器完全合规，报告此证据边界。

- [ ] **Step 5: 只清理本轮产物**

用 `rg` 确认本轮替换后产生的未引用 helper/import；删除本轮失败测试临时文件、Playwright `test-results` 和错误截图。不得删除主工作区既有文件、`visual-preview` worktree 或用户/Gemini 改动。

- [ ] **Step 6: 最终报告**

报告：改动文件、测试摘要、Marker 和会话路径、Supabase migration 只读结论、Edge Function 部署状态、provider/model/generationSource/sourceAudit/map/weather 状态、截图路径和未解决外部 blocker。不得把 fixture E2E 当作 live provider 证据。

- [ ] **Step 7: 提交验收记录**

```bash
git add docs/acceptance/2026-08-13-progressive-agent-v2-audit.md docs/acceptance/screenshots/final-explore-handoff-2026-08-13
git commit -m "docs: record final travel agent acceptance"
```
