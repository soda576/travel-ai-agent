# 去哪玩全站黑白极简重设计实施计划

> **执行对象：** DeepSeek Harness 或其他 coding agent。必须在唯一工作区 `/Users/soda/Code/travel` 的当前分支直接实施；禁止创建 worktree、复制仓库或切换到其他目录。

**Goal:** 在不破坏 Travel Agent、地图、搜索、天气、行程、足迹、登录和 Supabase 数据闭环的前提下，将公开首页与全部功能页面统一迁移为“ElevenLabs 编辑式营销页面 × DeepSeek Harness 极简任务工作台”的黑白双主题设计。

**Architecture:** 保留 React 19、React Router、现有 service/types 和 Supabase Edge Function 契约。视觉系统由少量 CSS token、现有 UI primitives 和页面级语义 class 组成；先替换全局壳层与基础组件，再按页面族迁移，最后删除旧蓝绿渐变和暗色补丁。Agent 历史记录迁入左侧工作区，但仍由现有 conversation service 和 URL conversation ID 驱动。

**Tech Stack:** React 19、TypeScript 5.9、Vite 8、Tailwind CSS 3、CSS custom properties、Lucide React、Vitest、Playwright、Supabase、AMap。

## 0. 必读资料

按顺序完整阅读：

1. `/Users/soda/Code/travel/AGENTS.md`
2. `/Users/soda/Code/travel/docs/design/brand-spec.md`
3. `/Users/soda/Code/travel/docs/superpowers/specs/2026-08-15-monochrome-product-redesign-design.md`
4. `/Users/soda/Code/travel/elevenlabs-brand-package/DESIGN.md`
5. `/Users/soda/Code/travel/elevenlabs-brand-package/variables.css`
6. `/Users/soda/Code/travel/elevenlabs-brand-package/tokens.json`
7. `/Users/soda/Code/travel/elevenlabs-brand-package/页面素材/` 下全部截图
8. 当前 `src/App.tsx`、`src/index.css`、`src/components/layout/`、`src/pages/` 和 `tests/e2e/`。

参考包只用于提取布局、层级和 token，不得把 ElevenLabs 或 DeepSeek 的 Logo、产品截图、文案和专有素材写入本站。

## 1. 全局约束

### 唯一工作区

开始前必须运行：

```bash
cd /Users/soda/Code/travel
pwd
git worktree list
git status --short --branch
```

通过条件：

- `pwd` 必须是 `/Users/soda/Code/travel`。
- `git worktree list` 只能有这一条项目 worktree。
- 继续使用当前分支；不得创建分支、worktree、仓库副本或 `new-plan` 目录。
- 禁止 `git reset --hard`、`git clean`、`git checkout --`、批量恢复或覆盖用户文件。
- 不得提交本地参考包、`.env.local`、`apikey.txt`、`supabase/.temp`、`dist`、`node_modules` 和 Playwright 临时目录。

### 功能冻结

本计划是视觉和信息布局重构，不授权修改以下契约：

- `/travel-agent`、`/llm-proxy`、`/amap-proxy`、`/places-search`、`/inspiration-search` 请求与响应结构。
- planning state、conversation、message、guide run、trip、trip item、visit record 数据模型。
- Supabase migration、RLS、Edge Function secrets 或远端部署。
- 地点核验、真实坐标过滤、地图 `live/estimated/unavailable` 规则。
- 生成前逐步澄清、确认后生成、后台运行和会话恢复行为。
- 探索“以此规划”创建独立新会话的行为。
- 行程完成后写入足迹的闭环。

发现功能缺陷时先写回归测试并记录；只有与本轮 UI 迁移直接相关的适配问题才可修复。不得借视觉重构重写 service。

### 安全与真实性

- 不读取、打印、复制或提交任何 API Key、数据库密码、Supabase URL/ref 或私密 token。
- 前端设置页不得增加后端私钥输入框。
- 服务状态继续区分已配置、在线、降级和不可用；不得因新设计隐藏来源审计。
- 地图、天气、路线和 AI 来源文案必须保持真实。
- 不使用假数据填充视觉空白。

### 开发方式

- 每个 Task 先增加最小失败测试或 Playwright 断言，再修改实现。
- 每个 Task 结束运行目标测试、`npm run build` 和 `git diff --check`。
- 每个 Task 单独提交，显式 `git add <files>`；禁止 `git add .`、`git add -A`、`git commit -am`。
- 未通过目标测试不得进入下一个 Task。
- 不停留在半迁移状态；从 Task 1 连续执行到 Task 11，只有客观外部阻塞才停止。

## 2. 文件职责

### 新增样式文件

- `src/styles/design-tokens.css`：light/dark token、排版、间距、radius、shadow、motion。
- `src/styles/foundations.css`：body、标题、链接、focus、scrollbar、reduced motion 和基础表单。
- `src/styles/workspace.css`：Marketing/App shell、sidebar、topbar、content、mobile nav。
- `src/styles/components.css`：Button、Panel、Input、SegmentedControl、Badge、Modal、EmptyState。
- `src/styles/pages.css`：只保留无法由组件表达的页面布局；不得再次变成无边界巨型 CSS 文件。

`src/index.css` 继续作为 Tailwind 与样式入口，迁移完成后只负责 imports、Tailwind directives 和少量兼容 utilities。

### 复用与修改

- `src/components/ui/*`：统一语义组件，不在页面内重复硬编码颜色。
- `src/components/layout/MarketingShell.tsx`：编辑式营销壳。
- `src/components/layout/AppShell.tsx`：全高工作台壳。
- `src/components/layout/ConsoleSidebar.tsx`：全局导航、会话历史、城市、设置和账户。
- `src/components/layout/ConsoleMobileNav.tsx`：移动端三项导航。
- `src/components/agent/ConversationHistory.tsx`：可同时嵌入桌面侧栏与移动 drawer。
- 各 `src/pages/*.tsx`：只负责页面组合和业务状态，不新增第三方调用。

## 3. 不可回归用户路径

以下路径在每个相关页面迁移后必须继续通过：

1. 游客打开 `/`，可以进入规划、打开登录注册、查看来源和合规页面。
2. `/app` 新建对话；逐步选择人数、日期、出发地、交通；确认后才生成攻略。
3. Agent 运行时切换到探索或行程，再返回后进度和结果仍在。
4. 刷新后恢复当前 conversation、messages、planning state 和详细攻略。
5. `/app/explore` 搜索真实地点，地图 Marker 与结果卡双向联动。
6. 探索“以此规划”创建新 conversation，不覆盖旧对话。
7. `/app/explore?tab=footprint` 显示真实日历、地图和足迹筛选。
8. `/app/trips` 查看、保存、完成行程，完成后足迹出现。
9. `/places/:id` 显示真实来源、坐标状态和规划操作。
10. `/app/settings` 显示真实主题、账户与服务健康状态。
11. day/night 切换持久化；390、768、1280、1440 无横向溢出。

---

## Task 1：固定功能基线和视觉失败契约

**Files:**

- Modify: `tests/e2e/agent-console.spec.ts`
- Modify: `tests/e2e/landing-page.spec.ts`
- Modify: `tests/e2e/theme.spec.ts`
- Create: `tests/e2e/monochrome-redesign.spec.ts`
- Create: `scripts/design-system-contract.test.mjs`
- Modify: `vitest.config.ts`（仅在新测试无法被现有配置正确加载时）

- [ ] 运行未改造前基线并保存输出摘要：

```bash
npm test
npm run build
npm run harness
npm run verify:live
npm run test:e2e
npm audit --audit-level=high
```

- [ ] 在 `monochrome-redesign.spec.ts` 写失败断言：light/dark token 存在；桌面 sidebar 展开约 280px、折叠约 72px；Agent 历史位于左侧；首页无旧蓝绿渐变 Logo；功能页无旧浅蓝画布；设置页有内部导航；页面无横向溢出。
- [ ] 保留已有功能 E2E，不用删除或放宽断言规避视觉调整。
- [ ] `design-system-contract.test.mjs` 读取 CSS/关键组件，断言禁止新增旧 token 和硬编码模式：`#20B8E8`、`#2FA66A`、彩色统计卡 class、`rounded-3xl` 作为全局面板默认值。
- [ ] 测试应因新 token/布局尚未实现而失败，但原有功能测试必须仍通过。
- [ ] 将当前四档关键页面截图保存到临时、不提交的 `test-results/baseline-monochrome/`，用于人工比对。

**Commit:** `test: define monochrome redesign contract`

---

## Task 2：建立设计 Token、基础样式和 UI primitives

**Files:**

- Create: `src/styles/design-tokens.css`
- Create: `src/styles/foundations.css`
- Create: `src/styles/components.css`
- Modify: `src/index.css`
- Modify: `src/components/ui/Button.tsx`
- Modify: `src/components/ui/Panel.tsx`
- Modify: `src/components/ui/PageHeader.tsx`
- Modify: `src/components/ui/SegmentedControl.tsx`
- Modify: `src/components/ui/EmptyState.tsx`

- [ ] 按设计草案实现 `--qn-*` light/dark token；旧 token 在迁移期可以做单向 alias，但页面不得继续新增旧 token。
- [ ] 建立字体、排版、focus、链接、表单、reduced motion 和滚动条规则。
- [ ] Button 只提供 `primary | secondary | ghost | destructive`；主按钮近黑，focus 使用唯一低饱和冷色。
- [ ] Panel 默认 12px radius、1px hairline、无阴影；浮层通过显式 variant 获得低透明阴影。
- [ ] PageHeader 去除装饰性 Sparkles 和彩色图标背景。
- [ ] SegmentedControl、EmptyState 完成 light/dark、hover/focus/disabled。
- [ ] 修改测试让 token 与 primitives 通过，页面布局测试仍可失败。

**Verify:**

```bash
npm test -- scripts/design-system-contract.test.mjs
npm test
npm run build
git diff --check
```

**Commit:** `feat: establish monochrome design system`

---

## Task 3：重构全局工作台壳层和左侧历史

**Files:**

- Create: `src/styles/workspace.css`
- Modify: `src/components/layout/AppShell.tsx`
- Modify: `src/components/layout/ConsoleSidebar.tsx`
- Modify: `src/components/layout/ConsoleMobileNav.tsx`
- Modify: `src/components/agent/ConversationHistory.tsx`
- Modify: `src/pages/ConsoleHomePage.tsx`
- Modify: `src/services/conversationService.ts`（仅增加 UI 订阅/通知能力，禁止改数据结构）
- Create/Modify: 对应 service/component tests

- [ ] 先写测试证明：历史记录桌面位于左侧；右侧历史栏消失；选择、新建、重命名、删除继续工作；URL conversation ID 正确；移动端 drawer 从左侧打开。
- [ ] `ConsoleSidebar` 展开 280px、折叠 72px；主导航、会话历史、城市、设置和账户形成一个连续工作区。
- [ ] 只在 `/app` 显示会话历史；探索、行程、设置仍显示全局导航，不伪造历史数据。
- [ ] 若父子状态同步需要事件，给 `conversationService` 增加最小 `subscribe(listener)`；不引入状态管理库。
- [ ] 删除 ConsoleHomePage 的右侧 history column；聊天占满剩余宽度。
- [ ] AppShell 取消浅蓝画布、悬浮大 topbar 和全局厚 footer；合规入口迁入设置/账户菜单但路由继续可访问。
- [ ] Mobile drawer 支持 Escape、遮罩关闭、焦点恢复；底部导航不遮挡 Composer。
- [ ] 保留所有 `data-testid`，必要时增加语义 test id，不重命名已有功能测试依赖。

**Verify:**

```bash
npm test -- src/services/conversationService.test.ts
npm run test:agent-console
npm run build
git diff --check
```

**Commit:** `feat: move conversation history into workspace sidebar`

---

## Task 4：迁移公开首页、登录和合规页面

**Files:**

- Modify: `src/components/layout/MarketingShell.tsx`
- Modify: `src/pages/LandingPage.tsx`
- Modify: `src/components/planning/PlanningComposer.tsx`
- Modify: `src/components/auth/AuthForm.tsx`
- Modify: `src/pages/LoginPage.tsx`
- Modify: `src/pages/LegalPage.tsx`
- Modify: `src/components/feedback/FeedbackPanel.tsx`
- Modify: `tests/e2e/landing-page.spec.ts`
- Modify: `tests/e2e/monochrome-redesign.spec.ts`

- [ ] 先写失败断言覆盖：编辑式 Hero、右侧账号入口、游客规划输入、真实产品工作流区域、移动端 header、登录 dialog 可关闭。
- [ ] Hero 使用大字号、宽留白和真实 PlanningComposer；不复制 ElevenLabs 文案或渐变球。
- [ ] 保留右侧登录/注册面板或显著账号区域，满足游客首屏要求。
- [ ] 首页内容色彩只来自项目自身真实地图/Agent UI 示例，不加入假旅行照片。
- [ ] Marketing header 64px 左右，近黑主 CTA、透明次按钮；移动端保持紧凑。
- [ ] Login/AuthForm 使用同一中性表单规范；错误、loading、disabled、协议校验完整。
- [ ] Legal/Feedback 使用单栏编辑式正文，不做彩色卡片墙。
- [ ] 删除旧 route choreography 中纯装饰且与新方向冲突的持续漂浮；保留服务于路线理解的轻量动效和 reduced-motion fallback。

**Verify:**

```bash
npm run test:e2e -- tests/e2e/landing-page.spec.ts tests/e2e/monochrome-redesign.spec.ts
npm test
npm run build
git diff --check
```

**Commit:** `feat: redesign marketing and authentication surfaces`

---

## Task 5：迁移 Agent 对话与攻略阅读体验

**Files:**

- Modify: `src/components/agent/TravelChat.tsx`
- Modify: `src/components/agent/ChatComposer.tsx`
- Modify: `src/components/agent/AgentTurnMessage.tsx`
- Modify: `src/components/agent/AgentQuestionCard.tsx`
- Modify: `src/components/agent/QuickOptionQuestion.tsx`
- Modify: `src/components/agent/DateRangeQuestion.tsx`
- Modify: `src/components/agent/LocationQuestion.tsx`
- Modify: `src/components/agent/PreferenceQuestion.tsx`
- Modify: `src/components/agent/PlanningConfirmationCard.tsx`
- Modify: `src/components/agent/AgentRunTrace.tsx`
- Modify: `src/components/agent/DetailedGuideCard.tsx`
- Modify: `src/components/agent/GuideEvidenceList.tsx`
- Modify: `src/components/agent/GuideMessageCard.tsx`
- Modify: `src/components/agent/AttachmentBar.tsx`
- Modify: Agent component tests and `tests/e2e/agent-console.spec.ts`

- [ ] 先补视觉结构测试，功能 E2E 必须继续覆盖逐步提问、确认后生成、刷新恢复、跨路由后台完成和来源审计。
- [ ] 用户消息近黑底白字；Agent 普通消息使用无大气泡的文档排版或中性表面。
- [ ] 所有 clarification 组件共享同一问题卡 geometry；日期范围、地点搜索和多选仍保持各自可用交互。
- [ ] Composer 固定在聊天区域底部，最大宽度约 900–960px；附件、停止、发送状态不丢失。
- [ ] AgentRunTrace 只在确认生成后显示；默认折叠已完成步骤；不把内部思维链作为内容展示。
- [ ] DetailedGuide 改为清晰文档层级：概览、日期天气、时间轴、交通、预算、避坑、备选、地图与来源；避免卡片套卡片。
- [ ] `provider/model/generationSource/mapState/sourceAudit` 全部保留并可读。
- [ ] 不修改请求节流、后台任务、Agent reducer 或服务端逻辑。

**Verify:**

```bash
npm test -- src/components/agent
npm run test:agent-console
npm run verify:live
npm run build
git diff --check
```

**Commit:** `feat: redesign agent conversation workspace`

---

## Task 6：迁移探索、地图、灵感与足迹

**Files:**

- Modify: `src/pages/ExplorePage.tsx`
- Modify: `src/components/explore/ExploreMapPanel.tsx`
- Modify: `src/components/explore/ExploreResultsPanel.tsx`
- Modify: `src/components/explore/InspirationFeed.tsx`
- Modify: `src/components/explore/InspirationCard.tsx`
- Modify: `src/pages/FootprintPage.tsx`
- Modify: `src/components/visit/FootprintStats.tsx`
- Modify: `src/components/visit/VisitRecordModal.tsx`
- Modify: `src/components/cards/PlaceCard.tsx`
- Modify: Explore/marker tests and E2E

- [ ] 先写布局断言：桌面地图 sticky、右侧结果列表有独立 scrollbar、选中 Marker 与结果卡同步、移动端地图/结果切换。
- [ ] 地图继续作为页面主要色彩区域；地图外 UI 使用中性色。
- [ ] 结果栏 360–400px，独立滚动；卡片取消彩色描边，只保留选中 focus 与真实来源状态。
- [ ] 搜索、loading、无 Key、无结果、服务降级文案与行为保持不变。
- [ ] Inspiration 使用编辑式列表或双栏；显示 `sourceUrl`、来源和摘要，不加入百科/教育结果。
- [ ] Footprint 统计改为单色数字＋分隔线；取消粉黄绿蓝统计宫格。
- [ ] 日历、月份切换、日期筛选、真实 Marker、记录弹窗和删除闭环保持可用。
- [ ] “以此规划”仍原子创建新 conversation，并直接进入第一步 clarification。

**Verify:**

```bash
npm test -- src/services/exploreMarkerService.test.ts src/services/explorePlanningHandoffService.test.ts
npm run test:agent-console
npm run build
git diff --check
```

**Commit:** `feat: redesign explore and footprint workbench`

---

## Task 7：迁移行程单、地点详情和管理页面

**Files:**

- Modify: `src/pages/TripsConsolePage.tsx`
- Modify: `src/components/trip/TripCard.tsx`
- Modify: `src/components/trip/TripDetailView.tsx`
- Modify: `src/components/route/RouteTimeline.tsx`
- Modify: `src/components/map/RouteMap.tsx`
- Modify: `src/components/weather/WeatherAdviceCard.tsx`
- Modify: `src/pages/PlaceDetailPage.tsx`
- Modify: `src/pages/AdminPlacesPage.tsx`
- Modify: related tests and E2E

- [ ] 先写测试覆盖行程筛选、详情进入、完成节点、完成行程、足迹写入和返回列表。
- [ ] 行程首页改为列表优先；日期、标题、状态、进度清晰对齐；不再使用三列彩色卡片。
- [ ] 行程详情使用文档＋时间轴＋真实地图布局；天气和预算状态使用语义色，不用彩色背景块。
- [ ] 地点详情采用正文主栏＋sticky actions；真实来源、坐标、复核状态始终可见。
- [ ] 想去/去过/规划操作继续可用，删除独立收藏页不等于删除地点动作。
- [ ] Admin 使用紧凑表格/列表与中性筛选，不改变审核逻辑和数据服务。

**Verify:**

```bash
npm test
npm run test:agent-console
npm run build
git diff --check
```

**Commit:** `feat: redesign trips and place management`

---

## Task 8：迁移设置、服务健康、主题和全局浮层

**Files:**

- Modify: `src/pages/SettingsPage.tsx`
- Modify: `src/components/settings/ThemeSwitch.tsx`
- Modify: `src/components/settings/ServiceHealthBoard.tsx`
- Modify: `src/components/settings/CompliancePortal.tsx`
- Modify: `src/components/layout/CitySelector.tsx`
- Modify: `src/components/visit/VisitRecordModal.tsx`
- Modify: `src/components/feedback/FeedbackPanel.tsx`
- Modify: `tests/e2e/theme.spec.ts`
- Modify: `tests/e2e/monochrome-redesign.spec.ts`

- [ ] 先写设置内部导航和主题持久化失败测试。
- [ ] 设置页采用居中主面板＋内部左侧导航：通用设置、账户与同步、服务状态、隐私与数据、反馈与纠错。
- [ ] 主题选择为浅色/深色/跟随系统，保留当前持久化语义。
- [ ] 服务状态以紧凑设置行展示真实探测状态；不显示真实 Key、URL 或项目 ref。
- [ ] 不添加“打开配置文件”或浏览器填写服务器 Key 的能力。
- [ ] CitySelector、VisitRecord、Auth、Feedback 等 Modal 统一 backdrop、surface、focus trap、Escape 与移动端高度。
- [ ] 暗色设置页达到可读对比度，不使用全局 `!important` 修补单个 Tailwind 颜色。

**Verify:**

```bash
npm run test:e2e -- tests/e2e/theme.spec.ts tests/e2e/monochrome-redesign.spec.ts
npm test
npm run build
git diff --check
```

**Commit:** `feat: redesign settings and global dialogs`

---

## Task 9：完成四档响应式、无障碍和动效

**Files:**

- Modify: `src/styles/foundations.css`
- Modify: `src/styles/workspace.css`
- Modify: `src/styles/components.css`
- Modify: `src/styles/pages.css`
- Modify: `tests/e2e/monochrome-redesign.spec.ts`
- Modify: `tests/e2e/agent-console.spec.ts`

- [ ] 在 390×844、768×1024、1280×720、1440×900 检查所有页面族。
- [ ] Playwright 断言 `document.documentElement.scrollWidth <= clientWidth`。
- [ ] 所有 icon-only button 有 accessible name；表单有 label；drawer/modal 支持 Escape 和焦点恢复。
- [ ] 点击目标至少 44×44；辅助文本不低于 12px；正文默认不低于 16px。
- [ ] 动效统一 120–240ms；hover 只改变一个主要属性；`prefers-reduced-motion` 关闭位移和持续动画。
- [ ] Agent Composer、地图、结果列表和底部导航在移动端不重叠。
- [ ] 截图人工检查文本截断、布局跳动、暗色对比和地图容器高度。

**Verify:**

```bash
npm run test:e2e
npm test
npm run build
git diff --check
```

**Commit:** `fix: complete responsive and accessible monochrome layouts`

---

## Task 10：删除旧视觉代码与冗余样式

**Files:**

- Modify: `src/index.css`
- Modify: `src/styles/*.css`
- Modify: migrated TSX files
- Modify: `scripts/design-system-contract.test.mjs`
- Modify: `docs/compatibility/deletion-candidates.md`

- [ ] 使用 `rg` 查找旧硬编码颜色、旧 token、废弃 class、装饰性 Sparkles 和被新组件取代的 CSS。
- [ ] 只删除确认无引用且已经由新系统替代的样式/组件；不得删除 service、types、数据库表、迁移或用户数据能力。
- [ ] 删除当前针对 Tailwind class 字符串的大量 dark `!important` 覆盖，确保暗色由 token 驱动。
- [ ] `src/index.css` 不再承担所有页面细节；避免同一 selector 在多个文件冲突。
- [ ] 运行 `rg` 和测试证明没有旧视觉依赖；记录因兼容路由或第三方地图必须保留的例外。

**Required checks:**

```bash
rg -n "#20B8E8|#2FA66A|F5FBFF|rounded-3xl|shadow-2xl|gradient-to-tr" src
rg -n "!important" src/index.css src/styles
npm test
npm run build
npm run test:e2e
git diff --check
```

任何匹配都必须逐项解释；不得通过删除测试或降低断言消除匹配。

**Commit:** `refactor: remove legacy colorful visual system`

---

## Task 11：完整验收、截图与交付报告

**Files:**

- Create: `docs/acceptance/monochrome-product-redesign-acceptance.md`
- Create/Update: `docs/acceptance/screenshots/monochrome-redesign/*.png`
- Modify: screenshot script or package command（仅在现有脚本不能覆盖页面时）

### 自动验收

从新鲜终端按顺序运行：

```bash
cd /Users/soda/Code/travel
npm run harness
npm test
npm run build
npm run verify:live
npm run test:e2e
npm run test:agent-console
npm audit --audit-level=high
git diff --check
git status --short
```

任何命令非 0 都不能宣布完成。`verify:live` 必须继续证明 DeepSeek、Serper、高德 POI/天气/路线和 Travel Agent V2 的真实来源；视觉重构不得把 live 状态降级为规则方案。

### 必须截图

至少生成：

- `landing-light-1440x900.png`
- `landing-dark-390x844.png`
- `agent-sidebar-expanded-1280x720.png`
- `agent-sidebar-collapsed-1280x720.png`
- `agent-progressive-question-390x844.png`
- `agent-detailed-guide-1440x900.png`
- `explore-map-results-1440x900.png`
- `explore-mobile-results-390x844.png`
- `footprint-768x1024.png`
- `trips-list-1280x720.png`
- `trip-detail-1440x900.png`
- `settings-light-1280x720.png`
- `settings-dark-1280x720.png`
- `place-detail-768x1024.png`

### 人工浏览器路径

逐项检查：

1. `/`
2. `/login`
3. `/app`
4. `/app/explore`
5. `/app/explore?tab=inspiration`
6. `/app/explore?tab=footprint`
7. `/app/trips`
8. `/app/settings`
9. `/places/<真实地点 id>`
10. `/privacy`、`/terms`、`/sources`、`/feedback`
11. `/admin/places`

检查 console error、unhandled rejection、横向滚动、焦点、dark/light、刷新恢复和服务降级文案。

### 最终报告

`monochrome-product-redesign-acceptance.md` 必须列出：

- 每个 Task 的提交号和改动文件。
- 测试命令、退出码、测试数量和 E2E 数量。
- live-provider 状态，不含 URL、Key、ref 或秘密。
- 四档响应式与 light/dark 截图路径。
- 核心功能人工路径结果。
- 删除的旧样式、保留的兼容能力。
- 客观外部阻塞；不得把未完成视觉或功能包装成 blocker。

完成后工作区必须没有意外未提交改动。不要 push、创建 PR、部署 Edge Function 或执行数据库 migration，除非用户另行明确授权。

## 4. 完成定义

只有同时满足以下条件才算完成：

- 全部页面族迁移到同一黑白极简 token 系统。
- Agent 历史在左侧；展开、折叠、移动 drawer 全部可用。
- 浅色、深色和四档响应式通过。
- 旧蓝绿渐变、彩色统计宫格和暗色 `!important` 补丁已删除。
- 全部原有功能测试和新增视觉契约通过。
- DeepSeek、Serper、高德与 Supabase 应用链路没有因 UI 重构失效。
- 截图和验收报告齐全。
- 唯一工作区仍为 `/Users/soda/Code/travel`。
