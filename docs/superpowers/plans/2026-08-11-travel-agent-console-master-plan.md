# 去哪玩官网与旅行 Agent 控制台实施总规划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在保留现有登录、地点、推荐、攻略、地图、收藏、足迹、设置和合规能力的前提下，把项目升级为独立官网加四区旅行 Agent 控制台，并完成从多轮对话到探索、保存行程、逐项执行和足迹回写的闭环。

**Architecture:** `/` 作为独立营销官网，`/app` 作为登录前可体验、登录后可同步的控制台。前端继续使用 React 19；Agent 层采用框架中立的 `AgentRuntime` 契约，默认参考单 Agent Plan-and-Execute，允许实现者选择 ReAct、LangGraph、AutoGen、OpenAI Agents SDK 或自定义编排，但任何实现都必须复用同一组工具、结构化输出、事件流、来源核验和降级规则。

**Tech Stack:** React 19、TypeScript 5.9、Vite 8、React Router 7、Tailwind CSS、Lucide React、Vitest、Supabase Auth/Postgres/Storage/Edge Functions、高德地图与 Web Service、OpenAI-compatible LLM Proxy、合规灵感搜索。

## Global Constraints

- 当前代码默认保留。任何删除必须先列出目标、替代入口、数据影响和回滚方式，并取得用户明确确认。
- 只改动与本规划直接相关的代码，不清理无关代码，不覆盖用户已有工作区改动。
- 禁止使用 `git add -A` 或 `git add .`；每次只暂存当前任务明确列出的文件。
- `/` 是独立官网，`/app` 是四区控制台；官网右上角同时提供“进入控制台”和“登录 / 注册”。
- 控制台主导航固定为首页、探索、行程单、设置；设置位于左下角，侧栏支持折叠并持久化。
- `/plan`、`/planner`、`/random`、`/wishlist`、`/footprint` 第一阶段全部保留兼容入口。
- React 是前端框架；Agent 编排运行在 service/后端代理层，不在页面组件中直接调用私密第三方 API。
- Agent 框架可以由实现模型选择，但必须通过统一 `AgentRuntime` 接口；框架选择不得渗透到页面组件。
- 不向用户展示模型隐藏的逐字思维链，只展示工具、阶段、来源、耗时、错误和降级等可验证执行轨迹。
- AI 输出必须经过结构校验、精选地点/候选地点资格校验、来源校验以及价格、营业时间和路线防编造检查。
- 未配置 LLM、地图、天气或搜索服务时仍须提供可用的规则规划和列表降级，不得白屏或阻断核心流程。
- 小红书等第三方链接只处理用户主动提供的链接、分享文本、截图或授权正文；不抓取未授权全文和图片。
- 私密 Key 只允许存在于 Supabase Edge Function Secrets、服务器环境或部署平台 Secret；不得写入前端、localStorage、文档或构建产物。
- 北京原始 OSM 索引只用于召回；`curationStatus !== "curated"` 的候选不得无标注地进入最终推荐。
- 视觉保持清爽、轻盈、活泼和高级：浅蓝白渐变、克制圆角、柔和阴影、黑色主操作、旅行蓝强调色；不复制参考网站品牌和素材。
- 桌面优先，同时覆盖 390×844、768×1024、1280×720、1440×900；不得出现横向滚动、遮挡和按钮溢出。
- 每个实施任务先写失败测试或 harness 检查，再写最小实现，再运行相关测试。
- 每个阶段结束至少运行相关 Vitest；最终必须运行 `npm run harness`、`npm test`、`npm run build` 和 `npm audit --audit-level=high`。

---

## 1. 当前状态与差距基线

### 1.1 已有能力，全部优先复用

| 能力 | 当前文件 | 处理方式 |
|---|---|---|
| React 路由和懒加载 | `src/App.tsx` | 扩展为官网与控制台两套路由，不重写全局状态 |
| 当前左侧工作台 | `src/components/layout/AppShell.tsx` | 演进为控制台 Shell，保留现有上下文注入 |
| 首页自然语言入口 | `src/pages/PlanEntryPage.tsx`、`src/components/planning/PlanningComposer.tsx` | 迁入 `/app` 对话首页，升级为消息流与附件输入 |
| 一次性攻略生成 | `src/pages/PlannerPage.tsx` | 拆出可复用结果卡和工具服务，保留旧路由 |
| 结构化攻略与规则降级 | `src/services/recommendationService.ts`、`src/services/aiService.ts` | 包装为 Agent 工具，不把逻辑复制进新页面 |
| 地点搜索与数据治理 | `src/services/poiSearchService.ts`、`src/services/placeService.ts` | 作为地点核验工具和探索搜索来源 |
| 地图与路线 | `src/components/map/RouteMap.tsx`、`src/services/mapService.ts` | 保留路线地图，新增通用探索地图组件 |
| 天气 | `src/services/weatherService.ts` | 作为 Agent 工具和探索侧栏数据源 |
| 攻略导入与灵感搜索 | `src/services/inspirationImportService.ts`、`src/services/inspirationSearchService.ts` | 加入附件/链接解析流水线，保持版权边界 |
| 最近计划 | `src/types/planSession.ts`、`src/services/planSessionService.ts` | 兼容读取，升级为多会话和多行程 |
| 收藏与足迹 | `src/services/appDataService.ts`、`src/pages/WishlistPage.tsx`、`src/pages/FootprintPage.tsx` | 分别并入行程单和探索，旧页面保留 |
| 登录与本地降级 | `src/services/authService.ts`、`src/components/auth/AuthForm.tsx` | 官网弹窗与 `/login` 共用，不建立第二套认证 |
| 设置和服务状态 | `src/pages/SettingsPage.tsx`、`src/services/serviceHealthService.ts` | 扩充而不删除已有配置状态 |
| Supabase 数据与 RLS | `supabase/migrations/` | 只追加迁移，不修改已执行迁移 |
| 合规与反馈 | `src/pages/LegalPage.tsx`、`src/services/feedbackService.ts` | 全部保留并在新 Shell 中可访问 |

### 1.2 当前验证基线

- `npm run harness`：通过；99 个北京精选地点、240 个打包 OSM 候选、24,227 条全量 OSM 记录。
- `npm test`：7 个测试文件、10 个测试通过。
- `npm run build`：通过。
- `npm audit --audit-level=high`：无 high/critical；当前有 1 个 low 级开发依赖问题。
- 当前工作区包含用户已有删除和新增素材；实施者必须保留这些状态，不能借本任务清理。

### 1.3 目标差距

1. `/` 需要从极简输入页改为独立品牌官网。
2. 控制台导航需要对齐首页、探索、行程单、设置。
3. 规划器需要从一次性表单升级为多轮会话、历史记录和流式执行状态。
4. 最近一次计划需要升级为多会话、多行程和版本可追溯。
5. 探索需要真实地图搜索、攻略侧栏、足迹标记和无地图列表降级。
6. 行程需要逐项完成、进度、整趟完成、足迹回写和撤销能力。
7. 设置需要补充旅行偏好、Agent 偏好、通知、数据导出/删除和侧栏状态。
8. 自动验收需要覆盖新路由、兼容路由、数据迁移、响应式和核心闭环。

---

## 2. 最终信息架构与交互设计

### 2.1 路由

| 路由 | 页面 | 行为 |
|---|---|---|
| `/` | `LandingPage` | 独立官网；可直接输入一句需求并转入 `/app` |
| `/login` | 现有 `LoginPage` | 保留独立登录；官网同时使用复用的登录弹窗 |
| `/app` | `ConsoleHomePage` | 多轮旅行规划对话；右侧为历史会话 |
| `/app/explore` | `ExplorePage` | 地图搜索、地点详情、攻略摘要和足迹可视化 |
| `/app/trips` | `TripsPage` | 草稿、即将出发、进行中、已完成、想去 |
| `/app/trips/:tripId` | `TripDetailPage` | 行程执行、逐项打勾、完成闭环 |
| `/app/settings` | 现有设置页的控制台入口 | 账户、偏好、Agent、通知、外观、服务、隐私 |
| `/places/:placeId` | 现有地点详情 | 保留，并能返回探索或行程 |
| `/privacy` 等 | 现有合规页 | 全部保留 |

兼容入口：

- `/plan` → `/app`，保留 `destination`、`mode`、`import` 查询参数。
- `/planner` 保留现有页面，生成或读取到 `planSessionId` 后可进入 `/app/trips/:tripId`。
- `/random` 保留现有页面，并在 `/app` 提供“帮我随机决定”快捷指令。
- `/wishlist` 保留现有页面，并在 `/app/trips?view=wishlist` 提供新入口。
- `/footprint` 保留现有页面，并在 `/app/explore?layer=visited` 提供新入口。

### 2.2 官网

首屏同时成立：顶部网站导航、品牌价值、主 CTA、轻量对话体验和登录入口。页面分区：

1. Hero：标题“把一句旅行想法，变成真正能出发的行程”；主 CTA“开始规划”；次 CTA“看看怎么玩”。
2. 轻量输入器：复用规划输入能力，输入后带参数进入 `/app`。
3. Agent 工作流程：理解需求、联网检索、核验来源、生成攻略、执行行程。
4. 四项产品能力：智能规划、地图探索、行程执行、旅行足迹。
5. 示例攻略：仅展示精选地点和来源可说明的图片。
6. 可信说明：真实服务来源、规则降级、版权和隐私边界。
7. Footer：隐私、协议、来源、反馈和 OSM 署名。

插画要求：优先使用项目 `public/assets/` 中来源明确的资产；新增 AI 图像必须原创并记录生成说明，不复制参考网站品牌、人物或构图。

### 2.3 控制台首页

桌面为左侧导航、中间对话、右侧历史三栏；平板把历史改为抽屉；手机使用底部四项导航。

对话流程：

1. 用户输入文字、链接或附件。
2. Agent 识别城市、日期、出发地、预算、同行人、交通和偏好。
3. 缺少关键条件时只追问一个最重要的问题。
4. Agent 执行地点搜索、公开攻略摘要搜索、天气、路线、预算与来源核验。
5. 输出地点、餐饮、打卡点、时间轴、预算、避坑和备选方案。
6. 用户可以继续修改，确认后点击“保存到行程单”。

右侧历史支持新建、重命名、继续、删除和状态筛选；游客写入 localStorage，登录后同步 Supabase。

执行轨迹只展示：`理解需求`、`制订计划`、`调用工具`、`核验来源`、`生成攻略`、`保存行程`，以及每步的来源、耗时、成功/降级/失败状态。

### 2.4 探索

- 地图为主，右侧为搜索和攻略面板。
- 搜索地点后定位、打点并显示精选信息、天气、附近第二站、攻略摘要和来源。
- 已去地点使用头像/深色标记；未去收藏使用心形标记；待核验 POI 使用不同图形并明确标注。
- 点击已完成行程可以显示该行程路线和访问顺序。
- 高德 JS 未配置或加载失败时显示可搜索地点列表，核心搜索和详情不阻断。
- 手机端使用顶部搜索和底部抽屉，地图与攻略可独立切换。

### 2.5 行程单

列表视图：草稿、即将出发、进行中、已完成、想去。每张卡显示目的地、日期、同行人、预算、数据来源和完成度。

详情视图按天组织：出发准备、去程、上午、午餐、下午、晚餐、返程、备选。每个步骤支持完成和撤销；完成后变绿，进度实时更新并持久化。

“行程圆满结束”需要二次确认，成功后：

1. 行程状态变为 `completed`。
2. 关联地点写入足迹；同地点重复记录采用现有 upsert 规则。
3. 探索地图刷新已去图层。
4. 打开评分、照片、笔记和是否愿意再去的补充面板。
5. 原攻略、来源审计和执行记录继续保留。

### 2.6 设置

- 账户与同步：账号、头像、同步状态、退出。
- 旅行偏好：默认出发地、预算、同行人、交通、饮食与活动偏好。
- Agent 偏好：回答详细度、自动联网、精选优先、追问方式。
- 通知：出发、天气变化、资料处理完成；未接通知服务时不得伪装已发送。
- 外观：浅色、深色、跟随系统、侧栏折叠状态。
- 服务状态：Supabase、高德、天气、LLM、攻略搜索和对象存储。
- 隐私与数据：导出当前用户数据、清空本地数据、删除云端数据和照片。
- 合规与反馈：协议、隐私、来源、OSM 署名和反馈。

---

## 3. Agent Runtime 与数据流设计

### 3.1 框架选择原则

实现模型必须在开始 Agent 任务前写入 `docs/decisions/agent-runtime.md`，记录：

- 选择的编排方式。
- 为什么适合当前 React + Supabase Edge Functions 架构。
- 新依赖、部署成本和降级方式。
- 如何满足下述 `AgentRuntime` 契约。

推荐默认：自定义单 Agent Plan-and-Execute。只有当持久化图状态、复杂分支或多 Agent 协作带来可验证收益时才引入 LangGraph/AutoGen 等依赖。

### 3.2 核心类型

新增 `src/types/agent.ts`：

```ts
export type AgentRunStage =
  | "understanding"
  | "planning"
  | "tool"
  | "verifying"
  | "composing"
  | "saving";

export type AgentRunEvent = {
  id: string;
  runId: string;
  sequence: number;
  stage: AgentRunStage;
  label: string;
  detail?: string;
  toolName?: string;
  source?: string;
  status: "running" | "ready" | "fallback" | "error";
  startedAt: string;
  completedAt?: string;
};

export type AgentRequest = {
  conversationId: string;
  messageId: string;
  text: string;
  attachmentIds: string[];
  cityId: string;
};

export type AgentResult = {
  replyMarkdown: string;
  planSession?: import("./planSession").PlanSession;
  sourceAudit: import("./planSession").PlanSourceAudit[];
  suggestedTitle?: string;
};

export interface AgentRuntime {
  run(request: AgentRequest, emit: (event: AgentRunEvent) => void): Promise<AgentResult>;
}
```

页面只依赖 `AgentRuntime`/HTTP 事件协议，不依赖具体框架对象。

### 3.3 工具目录

新增 `src/services/agentTools.ts`，只负责组合现有 service：

```ts
export type TravelAgentTools = {
  searchPlaces: typeof import("./poiSearchService").poiSearchService.search;
  parseInspirationText: typeof import("./inspirationImportService").inspirationImportService.parseText;
  parseInspirationUrl: typeof import("./inspirationImportService").inspirationImportService.parseUrl;
  searchInspiration: typeof import("./inspirationSearchService").inspirationSearchService.search;
  getWeather: typeof import("./weatherService").weatherService.getDailyForecast;
  buildGuide: typeof import("./recommendationService").recommendationService.buildGuide;
  savePlan: typeof import("./planSessionService").planSessionService.savePlanSession;
};
```

若现有方法名与签名不同，适配器在 `agentTools.ts` 中转换，不修改页面直接调用第三方服务。

### 3.4 运行流程

1. `understanding`：从用户消息和附件摘要提取结构化约束。
2. `planning`：决定是否追问，或生成有限步骤计划。
3. `tool`：调用地点、灵感、天气、路线和规则/LLM 攻略工具。
4. `verifying`：检查地点资格、来源、价格、营业时间和路线字段。
5. `composing`：生成结构化 `PlanSession` 和用户可读回复。
6. `saving`：只在用户确认后创建 `Trip`；生成中的计划仍属于会话草稿。

任何 LLM 失败都必须保留已取得的真实工具结果，再由规则引擎生成可用攻略。

### 3.5 传输协议

新增后端入口 `supabase/functions/travel-agent/index.ts`。响应采用 `application/x-ndjson`：每行一个 `AgentRunEvent` 或最终 `AgentResult`。若运行环境不支持流式传输，前端退化为轮询/一次性 JSON，但事件模型保持一致。

前端 `src/services/agentRuntimeService.ts` 提供：

```ts
export type RunAgentOptions = {
  signal?: AbortSignal;
  onEvent: (event: AgentRunEvent) => void;
};

export const agentRuntimeService: {
  run(request: AgentRequest, options: RunAgentOptions): Promise<AgentResult>;
};
```

未配置 `VITE_API_BASE_URL` 时调用浏览器端 `DeterministicPlanExecuteRuntime`，复用规则服务并产生相同事件。

---

## 4. 数据模型与兼容迁移

### 4.1 前端类型

新增 `src/types/conversation.ts`：

```ts
export type ConversationStatus = "planning" | "needs_confirmation" | "saved" | "completed";

export type Conversation = {
  id: string;
  title: string;
  cityId: string;
  status: ConversationStatus;
  latestPlanSessionId?: string;
  createdAt: string;
  updatedAt: string;
  persistence: "local" | "supabase";
};

export type ConversationMessage = {
  id: string;
  conversationId: string;
  role: "user" | "assistant" | "system";
  kind: "text" | "guide" | "status";
  content: string;
  attachmentIds: string[];
  sourceAudit: import("./planSession").PlanSourceAudit[];
  createdAt: string;
};

export type ConversationAttachment = {
  id: string;
  conversationId: string;
  name: string;
  mimeType: string;
  size: number;
  sourceType: "file" | "link" | "text";
  sourceUrl?: string;
  extractedText?: string;
  summary?: string;
  status: "ready" | "processing" | "unsupported" | "error";
};
```

新增 `src/types/trip.ts`：

```ts
export type TripStatus = "draft" | "upcoming" | "active" | "completed";
export type TripItemStatus = "pending" | "completed";

export type Trip = {
  id: string;
  conversationId?: string;
  planSessionId: string;
  title: string;
  cityId: string;
  status: TripStatus;
  startDate?: string;
  endDate?: string;
  placeIds: string[];
  progress: number;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  persistence: "local" | "supabase";
};

export type TripItem = {
  id: string;
  tripId: string;
  dayIndex: number;
  position: number;
  time?: string;
  title: string;
  description: string;
  placeId?: string;
  status: TripItemStatus;
  completedAt?: string;
};
```

### 4.2 Supabase 追加迁移

新增 `supabase/migrations/202608110001_agent_console.sql`，创建：

- `conversations`
- `conversation_messages`
- `conversation_attachments`
- `agent_runs`
- `agent_run_events`
- `trips`
- `trip_items`

所有用户数据表包含 `user_id uuid references auth.users(id) on delete cascade`，开启 RLS，只允许 `auth.uid() = user_id` 的 select/insert/update/delete。公共地点数据不复制进这些表，只保存 `place_id` 和不可变来源快照。

### 4.3 本地存储兼容

扩展而不是替换 `storageService`：

- 新 key：`qunawan.conversations`
- 新 key：`qunawan.conversation_messages`
- 新 key：`qunawan.conversation_attachments`
- 新 key：`qunawan.trips`
- 新 key：`qunawan.trip_items`
- 保留旧 key：`qunawan.plan_session`

首次读取新会话时，如果只有旧 `plan_session`，执行一次幂等迁移：创建一个 `saved` 会话和一个 `draft/upcoming` 行程，但不删除旧 key。迁移完成标记为 `qunawan.agent_console_migration_v1`。

---

## 5. 错误、权限和降级矩阵

| 场景 | 页面行为 | 数据行为 |
|---|---|---|
| 未登录 | 可以创建一次基础会话和本地行程；同步、跨设备和云端附件提示登录 | localStorage |
| LLM 未配置/失败 | 展示“规则规划”来源；继续生成时间轴、预算和备选 | 保存规则结果和错误事件 |
| 搜索未配置/失败 | 使用精选地点和本地 OSM 候选；不声称联网 | 来源标记 `curated/osm/rules` |
| 高德地图未配置 | 探索显示列表；路线显示本地估算 | 不伪装为实时地图/路线 |
| 天气未配置 | 显示规则天气建议和配置状态 | 来源标记 `rules` |
| 附件不支持 | 文件保留可见状态，提示支持类型；不静默丢失 | 状态 `unsupported` |
| 第三方链接无法解析 | 保存链接并要求用户粘贴分享文本或上传截图 | 不抓取全文 |
| Agent 流中断 | 保留已完成事件，提供重试；不重复创建行程 | 使用幂等 request/run id |
| Supabase 写入失败 | 保留本地结果并显示“仅本机保存” | `persistence: local` |
| 行程完成回写部分失败 | 行程保持 `active`，列出未完成的回写项并允许重试 | 使用事务/RPC或幂等补偿 |

---

## 6. 实施任务

### Task 1: 冻结基线与建立兼容验收

**Files:**
- Modify: `scripts/harness-check.mjs`
- Create: `scripts/route-compatibility.test.mjs`
- Create: `docs/acceptance/agent-console-baseline.md`

**Interfaces:**
- Consumes: 当前 `App.tsx` 路由、现有 harness 标记和 package scripts。
- Produces: 新旧路由和禁止删除项的静态验收；后续任务必须持续通过。

- [ ] **Step 1: 记录真实基线**

运行：

```bash
git status --short
npm run harness
npm test
npm run build
npm audit --audit-level=high
```

将命令、退出码、数据数量和已有工作区改动摘要写入 `docs/acceptance/agent-console-baseline.md`。不得写入密钥值。

- [ ] **Step 2: 写失败的路由兼容检查**

`scripts/route-compatibility.test.mjs` 读取 `src/App.tsx`，断言包含 `/`、`/app`、`/app/explore`、`/app/trips`、`/app/settings`，同时仍包含 `/planner`、`/random`、`/wishlist`、`/footprint`。

- [ ] **Step 3: 运行并验证失败**

Run: `node scripts/route-compatibility.test.mjs`

Expected: FAIL，缺少 `/app` 系列路由。

- [ ] **Step 4: 将检查接入 harness**

在 `scripts/harness-check.mjs` 中执行等价标记检查，错误信息必须指出缺少的具体路由，不得只输出“检查失败”。

- [ ] **Step 5: Commit**

```bash
git add scripts/harness-check.mjs scripts/route-compatibility.test.mjs docs/acceptance/agent-console-baseline.md
git commit -m "test: freeze agent console compatibility baseline"
```

### Task 2: 拆分官网与控制台路由

**Files:**
- Create: `src/pages/LandingPage.tsx`
- Create: `src/components/layout/MarketingShell.tsx`
- Modify: `src/App.tsx`
- Modify: `src/index.css`
- Test: `scripts/route-compatibility.test.mjs`

**Interfaces:**
- Consumes: `AuthForm`、`PlanningComposer`、现有 `AppContextValue`。
- Produces: `/` 官网和 `/app` 控制台入口；旧路由继续可访问。

- [ ] **Step 1: 扩充路由测试**

断言 `LandingPage` 只挂载在 `/`，控制台路由挂载现有 `AppShell`，旧路由仍存在。

- [ ] **Step 2: 运行并验证失败**

Run: `node scripts/route-compatibility.test.mjs`

Expected: FAIL，缺少 `LandingPage` 和目标路由。

- [ ] **Step 3: 实现最小官网 Shell**

`MarketingShell` 提供顶部导航、右上角“进入控制台”“登录 / 注册”、`Outlet` 和合规 Footer。登录弹窗复用 `AuthForm`，不得复制认证逻辑。

- [ ] **Step 4: 实现官网页面**

`LandingPage` 实现 Hero、轻量输入、工作流程、四项能力、可信来源和底部 CTA。轻量输入提交后导航到 `/app?destination=<encoded>`。

- [ ] **Step 5: 建立兼容路由**

在 `App.tsx` 中把 `/app` 指向现有规划入口的兼容版本；保留所有旧页面路由。不能在本任务删除 `PlanEntryPage` 或 `PlannerPage`。

- [ ] **Step 6: 验证**

Run: `node scripts/route-compatibility.test.mjs && npm run build`

Expected: PASS。

- [ ] **Step 7: Commit**

```bash
git add src/pages/LandingPage.tsx src/components/layout/MarketingShell.tsx src/App.tsx src/index.css scripts/route-compatibility.test.mjs
git commit -m "feat: separate landing site from travel console"
```

### Task 3: 建立四区控制台 Shell

**Files:**
- Modify: `src/components/layout/AppShell.tsx`
- Create: `src/components/layout/ConsoleSidebar.tsx`
- Create: `src/components/layout/ConsoleMobileNav.tsx`
- Create: `src/services/uiPreferenceService.ts`
- Create: `src/services/uiPreferenceService.test.ts`
- Modify: `src/index.css`

**Interfaces:**
- Produces: `uiPreferenceService.getSidebarCollapsed(): boolean`、`setSidebarCollapsed(value: boolean): void`。
- Produces: 四项导航 `/app`、`/app/explore`、`/app/trips`、`/app/settings`。

- [ ] **Step 1: 写折叠状态失败测试**

覆盖默认展开、保存折叠、损坏 localStorage 回退三种情况。

- [ ] **Step 2: 运行并验证失败**

Run: `npx vitest run src/services/uiPreferenceService.test.ts`

Expected: FAIL，service 不存在。

- [ ] **Step 3: 实现偏好 service 和导航**

使用独立 key `qunawan.console_ui`；设置入口固定在侧栏底部。折叠后保留图标、tooltip 和 `aria-label`。

- [ ] **Step 4: 保留旧功能入口**

随机推荐、收藏、足迹放入首页快捷操作或用户菜单；旧路由不从 `App.tsx` 删除。

- [ ] **Step 5: 验证**

Run: `npx vitest run src/services/uiPreferenceService.test.ts && npm run build`

- [ ] **Step 6: Commit**

```bash
git add src/components/layout/AppShell.tsx src/components/layout/ConsoleSidebar.tsx src/components/layout/ConsoleMobileNav.tsx src/services/uiPreferenceService.ts src/services/uiPreferenceService.test.ts src/index.css
git commit -m "feat: add collapsible four-section console navigation"
```

### Task 4: 新增会话、行程类型与本地兼容迁移

**Files:**
- Create: `src/types/conversation.ts`
- Create: `src/types/trip.ts`
- Modify: `src/services/storageService.ts`
- Create: `src/services/conversationService.ts`
- Create: `src/services/tripService.ts`
- Create: `src/services/conversationService.test.ts`
- Create: `src/services/tripService.test.ts`

**Interfaces:**
- Produces: `conversationService.list/create/rename/delete/addMessage/getMessages`。
- Produces: `tripService.list/get/createFromPlan/toggleItem/completeTrip`。
- Consumes: 旧 `PlanSession` 和 `qunawan.plan_session`。

- [ ] **Step 1: 写旧计划迁移失败测试**

给 localStorage 写入一个旧 `PlanSession`，断言首次 `conversationService.list()` 创建一个会话和一个行程，第二次读取不重复，旧 key 仍存在。

- [ ] **Step 2: 写多会话和行程进度失败测试**

覆盖创建、重命名、按更新时间排序、删除指定会话、行程步骤完成/撤销和进度百分比。

- [ ] **Step 3: 运行并验证失败**

Run: `npx vitest run src/services/conversationService.test.ts src/services/tripService.test.ts`

- [ ] **Step 4: 实现类型和本地 service**

所有写入先更新 localStorage；删除会话不得级联删除已经保存的行程，除非用户在独立确认中选择同时删除。

- [ ] **Step 5: 验证**

Run: `npx vitest run src/services/conversationService.test.ts src/services/tripService.test.ts`

- [ ] **Step 6: Commit**

```bash
git add src/types/conversation.ts src/types/trip.ts src/services/storageService.ts src/services/conversationService.ts src/services/tripService.ts src/services/conversationService.test.ts src/services/tripService.test.ts
git commit -m "feat: add compatible conversation and trip persistence"
```

### Task 5: 追加 Supabase 会话与行程数据模型

**Files:**
- Create: `supabase/migrations/202608110001_agent_console.sql`
- Create: `supabase/migrations/202608110001_agent_console.test.ts`
- Modify: `src/services/conversationService.ts`
- Modify: `src/services/tripService.ts`

**Interfaces:**
- Consumes: Task 4 的前端类型和本地 fallback。
- Produces: 登录用户的云端会话、消息、运行事件、行程和步骤同步。

- [ ] **Step 1: 写迁移结构失败测试**

断言七张新表、`user_id`、外键、索引、RLS 和 own-row policy 全部存在，并断言没有 `drop table`、没有修改旧 `plan_sessions` 数据。

- [ ] **Step 2: 运行并验证失败**

Run: `npx vitest run supabase/migrations/202608110001_agent_console.test.ts`

- [ ] **Step 3: 编写追加迁移**

表结构遵循第 4.2 节；`trip_items` 使用 `(trip_id, position)` 索引；`agent_run_events` 使用 `(agent_run_id, sequence)` 唯一约束。

- [ ] **Step 4: 接入云端同步**

登录且 Supabase 可用时读写云端；任何请求失败返回本地结果并将 `persistence` 标记为 `local`。

- [ ] **Step 5: 验证**

Run: `npx vitest run supabase/migrations/202608110001_agent_console.test.ts src/services/conversationService.test.ts src/services/tripService.test.ts`

- [ ] **Step 6: Commit**

```bash
git add supabase/migrations/202608110001_agent_console.sql supabase/migrations/202608110001_agent_console.test.ts src/services/conversationService.ts src/services/tripService.ts
git commit -m "feat: add secure agent conversation and trip schema"
```

### Task 6: 实现框架中立 Agent Runtime

**Files:**
- Create: `docs/decisions/agent-runtime.md`
- Create: `src/types/agent.ts`
- Create: `src/services/agentTools.ts`
- Create: `src/services/deterministicAgentRuntime.ts`
- Create: `src/services/agentRuntimeService.ts`
- Create: `src/services/agentRuntimeService.test.ts`
- Create: `supabase/functions/travel-agent/index.ts`

**Interfaces:**
- Produces: 第 3.2、3.3、3.5 节定义的接口。
- Consumes: 现有地点、攻略、天气、地图、搜索和计划会话 service。

- [ ] **Step 1: 写 ADR**

按照第 3.1 节记录选择。若引入 Agent 框架，列出精确版本、后端部署位置和无框架 fallback。

- [ ] **Step 2: 写事件序列失败测试**

输入“北京雨天亲子二百左右”，断言事件 sequence 严格递增，至少包含 understanding、planning、tool、verifying、composing；最终 `sourceAudit` 非空。

- [ ] **Step 3: 写失败降级测试**

模拟 LLM 和联网搜索抛错，断言仍返回规则攻略、事件包含 `fallback`，且不产生未经核验地点。

- [ ] **Step 4: 实现最小 runtime 和工具适配**

先实现 `DeterministicPlanExecuteRuntime`；页面不得直接 import 具体 runtime，只通过 `agentRuntimeService` 调用。

- [ ] **Step 5: 实现 Edge Function 协议**

校验请求字段、限制消息/附件长度、设置超时、输出 NDJSON 事件。服务端 Key 仅从 Deno env 读取。

- [ ] **Step 6: 验证**

Run: `npx vitest run src/services/agentRuntimeService.test.ts && npm run build`

- [ ] **Step 7: Commit**

```bash
git add docs/decisions/agent-runtime.md src/types/agent.ts src/services/agentTools.ts src/services/deterministicAgentRuntime.ts src/services/agentRuntimeService.ts src/services/agentRuntimeService.test.ts supabase/functions/travel-agent/index.ts
git commit -m "feat: add framework-neutral travel agent runtime"
```

### Task 7: 实现 ChatGPT 式对话与历史记录

**Files:**
- Create: `src/pages/ConsoleHomePage.tsx`
- Create: `src/components/agent/TravelChat.tsx`
- Create: `src/components/agent/ChatComposer.tsx`
- Create: `src/components/agent/ConversationHistory.tsx`
- Create: `src/components/agent/AgentRunTrace.tsx`
- Create: `src/components/agent/GuideMessageCard.tsx`
- Modify: `src/App.tsx`
- Modify: `src/index.css`
- Create: `scripts/chat-console-markers.test.mjs`

**Interfaces:**
- Consumes: Tasks 4–6 的 conversation、trip 和 agent services。
- Produces: `/app` 多轮会话、右侧历史和安全执行轨迹。

- [ ] **Step 1: 写 UI 标记失败检查**

断言新组件包含新建会话、历史状态、发送/停止、附件入口、执行轨迹和保存到行程单；断言页面不包含“完整思维链”“隐藏推理”等承诺。

- [ ] **Step 2: 运行并验证失败**

Run: `node scripts/chat-console-markers.test.mjs`

- [ ] **Step 3: 实现会话 UI**

首次输入创建会话；发送消息写入本地，再调用 runtime；事件增量更新 `AgentRunTrace`；最终回复写入消息列表。

- [ ] **Step 4: 实现历史操作**

支持新建、重命名、继续和删除确认。删除会话默认不删除已经保存的行程。

- [ ] **Step 5: 实现攻略消息卡**

展示地点、餐饮建议、时间轴、预算、路线、天气、避坑、备选和来源审计；只有结构化计划存在时显示“保存到行程单”。

- [ ] **Step 6: 验证**

Run: `node scripts/chat-console-markers.test.mjs && npm test && npm run build`

- [ ] **Step 7: Commit**

```bash
git add src/pages/ConsoleHomePage.tsx src/components/agent/TravelChat.tsx src/components/agent/ChatComposer.tsx src/components/agent/ConversationHistory.tsx src/components/agent/AgentRunTrace.tsx src/components/agent/GuideMessageCard.tsx src/App.tsx src/index.css scripts/chat-console-markers.test.mjs
git commit -m "feat: add conversational travel planning console"
```

### Task 8: 接入链接、文本和附件解析

**Files:**
- Create: `src/services/attachmentService.ts`
- Create: `src/services/attachmentService.test.ts`
- Modify: `src/components/agent/ChatComposer.tsx`
- Modify: `src/components/cards/InspirationImportPanel.tsx`
- Modify: `src/services/inspirationImportService.ts`

**Interfaces:**
- Produces: `validateFile(file: File): { ok: boolean; error?: string }`、`processFile(file: File, conversationId: string): Promise<ConversationAttachment>`、`processLink(url: string, conversationId: string): Promise<ConversationAttachment>`、`remove(attachmentId: string): Promise<void>`。
- Consumes: `ConversationAttachment` 和现有合规导入 service。

- [ ] **Step 1: 写文件与链接边界失败测试**

覆盖文本、图片、PDF、超限文件、不支持 MIME、普通链接和小红书链接。小红书只有链接时必须返回“保存链接并请求分享文本/截图”，不能声称抓取全文。

- [ ] **Step 2: 运行并验证失败**

Run: `npx vitest run src/services/attachmentService.test.ts`

- [ ] **Step 3: 实现验证与状态**

允许 `.txt`、`.md`、`.pdf`、`.png`、`.jpg`、`.jpeg`、`.webp`；限制数量和大小；图片/PDF 没有 OCR 服务时状态为 `ready` 但明确“将作为用户资料保存，未自动识别正文”。

- [ ] **Step 4: 接入输入器**

显示真实文件名、大小、处理状态、移除按钮和错误；上传失败不能清空用户已输入的文字。

- [ ] **Step 5: 验证**

Run: `npx vitest run src/services/attachmentService.test.ts && npm run build`

- [ ] **Step 6: Commit**

```bash
git add src/services/attachmentService.ts src/services/attachmentService.test.ts src/components/agent/ChatComposer.tsx src/components/cards/InspirationImportPanel.tsx src/services/inspirationImportService.ts
git commit -m "feat: add compliant travel source attachments"
```

### Task 9: 实现保存到行程单与多行程列表

**Files:**
- Create: `src/pages/TripsPage.tsx`
- Create: `src/components/trips/TripCard.tsx`
- Create: `src/components/trips/TripFilters.tsx`
- Modify: `src/components/agent/GuideMessageCard.tsx`
- Modify: `src/services/tripService.ts`
- Modify: `src/App.tsx`
- Create: `scripts/trips-page-markers.test.mjs`

**Interfaces:**
- Consumes: `tripService.createFromPlan(planSession, conversationId)`。
- Produces: `/app/trips` 和状态筛选。

- [ ] **Step 1: 写保存幂等失败测试**

同一 `planSessionId` 连续点击两次保存只创建一个 Trip；成功后会话状态变为 `saved`。

- [ ] **Step 2: 写页面标记失败检查**

断言存在草稿、即将出发、进行中、已完成和想去入口，以及完成度和来源状态。

- [ ] **Step 3: 实现保存和列表**

旧 `PlannerPage` 生成的 `PlanSession` 也可保存；无登录时本地保存，登录且云端失败时提示“仅本机保存”。

- [ ] **Step 4: 验证**

Run: `npx vitest run src/services/tripService.test.ts && node scripts/trips-page-markers.test.mjs && npm run build`

- [ ] **Step 5: Commit**

```bash
git add src/pages/TripsPage.tsx src/components/trips/TripCard.tsx src/components/trips/TripFilters.tsx src/components/agent/GuideMessageCard.tsx src/services/tripService.ts src/App.tsx scripts/trips-page-markers.test.mjs
git commit -m "feat: save agent plans into trip book"
```

### Task 10: 实现行程逐项执行与完成闭环

**Files:**
- Create: `src/pages/TripDetailPage.tsx`
- Create: `src/components/trips/TripTimeline.tsx`
- Create: `src/components/trips/CompleteTripDialog.tsx`
- Modify: `src/services/tripService.ts`
- Modify: `src/services/appDataService.ts`
- Modify: `src/App.tsx`
- Test: `src/services/tripService.test.ts`

**Interfaces:**
- Produces: `toggleItem(tripId, itemId)`、`completeTrip(tripId)`。
- Consumes: `appDataService.addVisit`，保持其现有照片和 upsert 逻辑。

- [ ] **Step 1: 写执行状态失败测试**

覆盖完成、撤销、刷新恢复、进度计算、禁止空行程直接完成和重复完成幂等。

- [ ] **Step 2: 写足迹回写失败测试**

完成行程时只回写有 `placeId` 的步骤；同一地点不产生重复足迹；任一回写失败时行程保持 `active` 并返回可重试明细。

- [ ] **Step 3: 实现时间轴**

完成步骤变绿但保持 WCAG AA 对比度；按钮包含图标、文本和 `aria-pressed`，允许撤销。

- [ ] **Step 4: 实现整趟完成**

二次确认后调用 service；成功打开现有 `VisitRecordModal` 或等价复用面板补充评分、照片和笔记。

- [ ] **Step 5: 验证**

Run: `npx vitest run src/services/tripService.test.ts && npm run build`

- [ ] **Step 6: Commit**

```bash
git add src/pages/TripDetailPage.tsx src/components/trips/TripTimeline.tsx src/components/trips/CompleteTripDialog.tsx src/services/tripService.ts src/services/appDataService.ts src/App.tsx src/services/tripService.test.ts
git commit -m "feat: complete trips and sync visited places"
```

### Task 11: 实现探索地图和攻略侧栏

**Files:**
- Create: `src/pages/ExplorePage.tsx`
- Create: `src/components/map/ExploreMap.tsx`
- Create: `src/components/map/ExploreSearchPanel.tsx`
- Create: `src/components/map/VisitedMapLayer.tsx`
- Modify: `src/services/mapService.ts`
- Modify: `src/App.tsx`
- Create: `src/services/mapService.test.ts`

**Interfaces:**
- Consumes: `poiSearchService`、`inspirationSearchService`、`weatherService`、`visits`、`wishlist`、`trips`。
- Produces: 地点定位、图层标记、攻略侧栏和列表降级。

- [ ] **Step 1: 扩充地图 service 失败测试**

覆盖地点搜索结果定位、已去/想去/待核验标记映射、高德不可用时返回列表数据。

- [ ] **Step 2: 运行并验证失败**

Run: `npx vitest run src/services/mapService.test.ts`

- [ ] **Step 3: 实现通用 ExploreMap**

不要破坏现有 `RouteMap`。`ExploreMap` 单独支持 markers、选中地点和访问状态；所有 AMap 实例在卸载时销毁。

- [ ] **Step 4: 实现搜索与攻略侧栏**

搜索“北京故宫”后定位最佳核验候选；右栏展示来源、天气、附近第二站和合规攻略摘要。待核验候选不得显示为精选。

- [ ] **Step 5: 实现足迹与行程图层**

已去地点使用深色/头像标记；已完成行程可显示访问顺序。地图失败时显示同一搜索结果的列表。

- [ ] **Step 6: 验证**

Run: `npx vitest run src/services/mapService.test.ts && npm run build`

- [ ] **Step 7: Commit**

```bash
git add src/pages/ExplorePage.tsx src/components/map/ExploreMap.tsx src/components/map/ExploreSearchPanel.tsx src/components/map/VisitedMapLayer.tsx src/services/mapService.ts src/services/mapService.test.ts src/App.tsx
git commit -m "feat: add searchable visited-place exploration map"
```

### Task 12: 扩充设置而不暴露密钥

**Files:**
- Modify: `src/pages/SettingsPage.tsx`
- Create: `src/components/settings/TravelPreferences.tsx`
- Create: `src/components/settings/AgentPreferences.tsx`
- Create: `src/components/settings/DataPrivacyActions.tsx`
- Modify: `src/types/user.ts`
- Modify: `src/services/storageService.ts`
- Create: `scripts/settings-security.test.mjs`

**Interfaces:**
- Produces: 扩展 `UserPreferences`，字段包含默认预算、同行人、交通、饮食、回答详细度、联网偏好和通知偏好。

- [ ] **Step 1: 写安全失败检查**

断言设置页不包含 `DEEPSEEK_API_KEY`、`OPENAI_API_KEY`、`AMAP_WEB_SERVICE_KEY` 输入框，不写入任意 secret 到 localStorage。

- [ ] **Step 2: 写偏好兼容测试**

旧偏好对象缺少新字段时使用明确默认值，不破坏 `currentCityId/commonOrigins/favoriteTags`。

- [ ] **Step 3: 实现设置分区**

保留当前主题、账户、收藏/足迹统计和服务状态；新增旅行、Agent、通知、数据和隐私分区。

- [ ] **Step 4: 实现数据操作**

导出只导出当前用户/当前浏览器数据；清空和删除必须二次确认并列出影响范围。云端删除失败时不得清空本地后宣称全部删除成功。

- [ ] **Step 5: 验证**

Run: `node scripts/settings-security.test.mjs && npm test && npm run build`

- [ ] **Step 6: Commit**

```bash
git add src/pages/SettingsPage.tsx src/components/settings/TravelPreferences.tsx src/components/settings/AgentPreferences.tsx src/components/settings/DataPrivacyActions.tsx src/types/user.ts src/services/storageService.ts scripts/settings-security.test.mjs
git commit -m "feat: expand safe travel and agent settings"
```

### Task 13: 统一视觉系统与响应式布局

**Files:**
- Modify: `docs/design-system.md`
- Modify: `src/index.css`
- Modify: `src/pages/LandingPage.tsx`
- Modify: `src/components/layout/MarketingShell.tsx`
- Modify: `src/components/layout/AppShell.tsx`
- Create: `scripts/responsive-markers.test.mjs`

**Interfaces:**
- Consumes: 已完成的官网、控制台、探索和行程页面。
- Produces: 统一 token、四档布局和可访问交互。

- [ ] **Step 1: 写设计系统决策**

在 `docs/design-system.md` 固化：

```text
背景：#F5FBFF → #FFFFFF
旅行蓝：#20B8E8
主文字：#12201F
辅助文字：#586B69
主操作：#101514
成功：#2FA66A
核心面板圆角：24px
控件圆角：14px
阴影：0 20px 60px rgba(32, 96, 120, 0.12)
动效：150-180ms；遵守 prefers-reduced-motion
```

- [ ] **Step 2: 写响应式失败检查**

断言 CSS 包含 390、768、1280 相关媒体规则、侧栏折叠、历史抽屉、地图底部抽屉和移动端安全区处理。

- [ ] **Step 3: 实现四档布局**

1440：三栏；1280：右栏收窄；768：侧栏/历史抽屉；390：底部导航和单列内容。不得通过缩放整个页面实现适配。

- [ ] **Step 4: 加入原创资产**

只使用来源可说明的现有/新生成资产；在文档中记录文件、来源和用途。素材缺失时使用 CSS 光感和真实地点卡，不放临时第三方图。

- [ ] **Step 5: 验证**

Run: `node scripts/responsive-markers.test.mjs && npm run build`

- [ ] **Step 6: Commit**

```bash
git add docs/design-system.md src/index.css src/pages/LandingPage.tsx src/components/layout/MarketingShell.tsx src/components/layout/AppShell.tsx scripts/responsive-markers.test.mjs public/assets
git commit -m "feat: unify responsive travel website design"
```

提交前必须使用 `git status --short public/assets` 确认只包含本任务明确使用且来源可说明的资产。

### Task 14: 扩充 Harness 和核心路径自动验收

**Files:**
- Modify: `scripts/harness-check.mjs`
- Create: `scripts/agent-console-flow.test.mjs`
- Modify: `package.json`
- Create: `docs/acceptance/agent-console-final.md`

**Interfaces:**
- Consumes: 全部新功能和兼容入口。
- Produces: 可重复的最终验收和交付记录。

- [ ] **Step 1: 写核心路径检查**

至少覆盖：

1. `/` 官网标记、控制台和登录入口。
2. `/app` 对话、附件、历史和执行轨迹。
3. “北京雨天亲子二百左右”规则降级生成攻略。
4. 保存到行程单。
5. 完成/撤销行程步骤。
6. 完成行程并产生足迹。
7. 探索页读取已去标记。
8. 设置页无私密 Key 输入。
9. 旧路由仍存在。
10. 新数据库迁移包含 RLS。

- [ ] **Step 2: 接入 package script**

新增 `"test:agent-console": "node scripts/agent-console-flow.test.mjs"`，并由 `npm run harness` 覆盖同等关键标记。

- [ ] **Step 3: 运行完整自动检查**

```bash
npm run harness
npm test
npm run test:agent-console
npm run build
npm audit --audit-level=high
```

Expected: 全部退出码 0；audit 无 high/critical。

- [ ] **Step 4: 人工路径与截图**

启动 `npm run preview`，记录：

- 官网 → 进入控制台 → 创建会话。
- 上传资料/粘贴链接 → 生成攻略 → 保存行程。
- 行程逐项完成 → 整趟完成 → 探索地图出现已去标记。
- 登录、退出和刷新恢复。
- 390、768、1280、1440 四档首页、对话、探索、行程、设置截图路径。
- 浏览器控制台阻断错误和横向滚动检查。

- [ ] **Step 5: 写最终验收记录**

`docs/acceptance/agent-console-final.md` 区分：静态检查通过、单元测试通过、浏览器路径通过、真实 API 已配置、无 Key 降级可用、未验证外部生产配置。

- [ ] **Step 6: Commit**

```bash
git add scripts/harness-check.mjs scripts/agent-console-flow.test.mjs package.json docs/acceptance/agent-console-final.md
git commit -m "test: verify complete travel agent console flow"
```

### Task 15: 删除候选审计，不执行删除

**Files:**
- Create: `docs/compatibility/deletion-candidates.md`

**Interfaces:**
- Consumes: 新旧路由使用情况、测试结果和数据迁移结果。
- Produces: 仅供用户审批的删除候选清单；本任务不删除文件。

- [ ] **Step 1: 列出候选**

每项包含旧文件/路由、当前用途、新替代入口、数据影响、回滚方法、建议“保留”或“可删除”。重点检查但不自动删除：`PlanEntryPage`、`PlannerPage`、`RandomPage`、`WishlistPage`、`FootprintPage` 和旧 CSS selector。

- [ ] **Step 2: 验证无实际删除**

Run: `git diff --diff-filter=D --name-only`

Expected: 输出中没有本规划实现者删除的现有功能文件；若工作区原本已有删除，必须在文档中标为实施前既有状态。

- [ ] **Step 3: 请求用户确认**

把清单交给用户。只有用户逐项确认后，另开清理任务，不在本实施计划中夹带删除。

- [ ] **Step 4: Commit**

```bash
git add docs/compatibility/deletion-candidates.md
git commit -m "docs: audit legacy travel feature compatibility"
```

---

## 7. 最终成功标准

完成不能只依据代码存在或构建通过，必须同时满足：

1. `/` 是完整官网，右上角可进入控制台并登录/注册。
2. `/app` 是多轮旅行规划对话，不是一次性表单换皮。
3. 右侧历史可以管理多个会话，旧最近计划可以兼容读取。
4. Agent 实现与页面解耦，输出安全执行轨迹而非隐藏思维链。
5. 无 Key 时规则规划可用；有 Key 时真实结果带来源并经过校验。
6. 用户可以把确认攻略保存成行程。
7. 行程步骤可以完成、撤销、刷新恢复并正确计算进度。
8. 整趟完成后足迹和探索地图同步更新。
9. 探索地图可以搜索地点；无地图服务时列表降级可用。
10. 设置覆盖账户、旅行、Agent、通知、外观、服务、隐私和数据删除。
11. 所有旧核心路由仍可访问或保留参数兼容跳转。
12. 未经用户批准没有删除现有功能。
13. 四档视口无横向滚动、重叠、遮挡和不可点击控件。
14. Harness、测试、构建和 audit 达到项目验收标准。
15. 验收记录明确区分本地降级、直接 API 验证、已部署服务和未验证生产状态。

---

## 8. 交给 Gemini 的初始提示词

将下面整段原样交给 Gemini。它是实施任务，不是让 Gemini 重新设计需求。

```text
你现在负责继续开发本地项目：/Users/soda/Code/travel

先完整阅读：
1. /Users/soda/Code/travel/AGENTS.md
2. /Users/soda/Code/travel/docs/superpowers/plans/2026-08-11-travel-agent-console-master-plan.md
3. 与当前任务直接相关的现有源码、测试、迁移和最近 git 记录

目标：严格执行主规划，把当前“去哪玩”项目升级为独立官网 `/` 与旅行 Agent 四区控制台 `/app`，同时兼容并复用现有代码。不要另起一个 demo，不要重建已有后端能力，不要把静态 UI 当成交付。

硬性规则：
- 当前项目已经有大量有效功能。默认保留所有现有页面、路由、service、数据库和用户数据。
- 未经用户明确确认，不得删除现有功能文件、路由、数据表或迁移。发现可能没必要的功能，只写入 `docs/compatibility/deletion-candidates.md`，本轮不要删除。
- 工作区可能已有用户改动。先运行 `git status --short`，记录基线；不得清理、覆盖或提交无关改动。
- 禁止 `git add -A` 和 `git add .`；只暂存当前任务明确修改的文件。
- 页面组件不得直接调用私密第三方 API；复用现有 service 或后端代理。
- 不得在源码、localStorage、文档、日志或构建产物中写入真实私密 Key。
- 不向用户展示模型隐藏的逐字思维链，只展示工具、阶段、来源、耗时、成功/失败/降级等可验证执行轨迹。
- 小红书等链接不得抓取或保存未授权全文和图片；只处理用户提供的链接、分享文本、截图或授权正文。
- OSM 未复核 POI 只用于召回，不得伪装为精选地点或直接写入最终攻略。
- 无 LLM、地图、天气、搜索 Key 时，核心流程必须使用规则/列表降级继续可用，但不能把降级数据标成实时数据。

Agent 框架选择：
- 你可以选择 ReAct、Plan-and-Execute、LangGraph、AutoGen、OpenAI Agents SDK 或自定义编排。
- 推荐优先评估自定义单 Agent Plan-and-Execute，因为当前是 React + Supabase Edge Functions 项目。
- 在实现前必须创建 `docs/decisions/agent-runtime.md`，说明选择、原因、依赖、部署成本和无框架 fallback。
- 无论选择什么框架，必须实现规划文档定义的 `AgentRuntime`、`AgentRequest`、`AgentRunEvent`、`AgentResult` 和工具适配契约；前端不能依赖具体框架。

执行方式：
1. 按主规划 Task 1 到 Task 15 顺序执行。
2. 每个 Task 先写会失败的测试或 harness 检查并运行确认失败，再写最小实现，再运行相关测试。
3. 每个 Task 完成后检查 diff，只提交该 Task 的文件；如果当前环境不允许提交，保留清晰的未提交 diff 和任务状态记录。
4. 不要因为总范围大就交付半成品并声称完成。如果一次上下文无法全部完成，在最后一个完整通过验收的 Task 边界停止，更新计划勾选状态，并写出精确交接：已完成任务、测试命令、失败输出、剩余任务、下一条命令。
5. 不要擅自降低 TypeScript 类型、删除测试、隐藏错误、用假按钮或纯静态状态绕过功能。

开始前运行并保存结果：
- git status --short
- npm run harness
- npm test
- npm run build
- npm audit --audit-level=high

最终必须运行：
- npm run harness
- npm test
- npm run test:agent-console
- npm run build
- npm audit --audit-level=high

最终交付必须包含：
- 实际修改文件清单
- 每个 Task 的完成状态
- 命令、退出码和测试数量
- 核心浏览器路径结果
- 390×844、768×1024、1280×720、1440×900 截图路径
- 真实 API 配置状态与无 Key 降级状态
- 数据数量与来源说明
- 未解决问题和客观外部阻塞
- `docs/compatibility/deletion-candidates.md`，只提出删除候选，不执行删除

现在先执行 Task 1：冻结基线与建立兼容验收。完成并验证 Task 1 后继续 Task 2，不要重新改写产品需求。
```

---

## 9. Gemini 完成后的独立验收输入

Gemini 完成后，保留代码、终端输出、验收文档和截图。验收者应从干净的新终端独立执行：

```bash
git status --short
git diff --stat
git diff --check
npm run harness
npm test
npm run test:agent-console
npm run build
npm audit --audit-level=high
```

随后按第 7 节逐项检查浏览器路径、响应式、数据迁移、权限、来源、降级和删除边界。不能把 Gemini 自报“完成”当作验收证据。
