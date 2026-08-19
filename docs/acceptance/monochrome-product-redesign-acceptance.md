# 去哪玩全站黑白极简重设计 · 验收报告

日期：2026-08-15
范围：`docs/superpowers/plans/2026-08-15-monochrome-product-redesign.md` Task 1–11
工作区：`/Users/soda/Code/travel`（唯一 worktree，分支 `main`）

---

## 1. 唯一工作区检查

```text
pwd              -> /Users/soda/Code/travel
git worktree list -> /Users/soda/Code/travel  7ff51a7 [main]   （仅此一条）
git status       -> 无未提交功能代码（仅最新验收截图产物，已随 Task 11 提交）
```

全程未创建 worktree / 分支 / 仓库副本 / `new-plan` 目录；未执行 `git reset --hard`、`git clean`、`git checkout --`、`git add .` / `-A` / `commit -am`。`elevenlabs-brand-package/` 仅作视觉参考，未改动、未提交。

## 2. Task 1–11 提交记录

| Task | 提交号 | 说明 | 关键文件 |
|---|---|---|---|
| 1 | `b35f199` | test: define monochrome redesign contract | `tests/e2e/monochrome-redesign.spec.ts`、`scripts/design-system-contract.test.mjs` |
| 2 | `683c2f4` | feat: establish monochrome design system | `src/styles/{design-tokens,foundations,components}.css`、`ui/*` 组件 |
| 3 | `2d14eb6` | feat: move conversation history into workspace sidebar | `ConsoleSidebar/AppShell/ConsoleMobileNav/ConversationHistory/ConsoleHomePage`、`conversationService.subscribe` |
| 4 | `c3f26d1` | feat: redesign marketing and authentication surfaces | `MarketingShell/LandingPage/LegalPage/PlanningComposer` |
| 5 | `5e806a9` | feat: redesign agent conversation workspace | `TravelChat` 及全部 agent 组件、问题卡/执行链/攻略文档化 |
| 6 | `43a569a` | feat: redesign explore and footprint workbench | `ExplorePage/ExploreMapPanel/ExploreResultsPanel/Inspiration*/Footprint*` |
| 7 | `c0730b2` | feat: redesign trips and place management | `TripsConsolePage/TripCard/TripDetailView/PlaceDetailPage/RouteMap/RouteTimeline/WeatherAdviceCard/AdminPlacesPage` |
| 8 | `d50f872` | feat: redesign settings and global dialogs | `SettingsPage` 内部导航、`ThemeSwitch` 三态主题、`ServiceHealthBoard/CompliancePortal/CitySelector/VisitRecordModal` |
| 9 | `d8a4374` | fix: complete responsive and accessible monochrome layouts | 四档视口溢出断言、icon-only 可访问名、drawer Escape/焦点恢复、移动端 Composer 不被遮挡 |
| 10 | `7ff51a7` | refactor: remove legacy colorful visual system | `src/index.css` -593 行：暗色 `!important` 覆盖、马卡龙宫格、蓝绿/黄油渐变、旧 landing 装饰 |
| 11 | 本提交 | docs: acceptance report + screenshots | `docs/acceptance/monochrome-product-redesign-acceptance.md`、`docs/acceptance/screenshots/monochrome-redesign/*.png`、`scripts/capture-monochrome-screenshots.mjs`、`scripts/harness-check.mjs`（按钮变体契约同步） |

## 3. 自动验收命令（最终运行，均为退出码 0）

| 命令 | 结果 | 数量 |
|---|---|---|
| `npm run harness` | 通过（104 精选地点 / 240 打包 OSM 候选 / 24227 完整 OSM 记录 + 启动元数据） | — |
| `npm test` | 通过 | 54 文件 / **140 tests** |
| `npm run build` | 通过（tsc + vite，产物在 `dist/`） | — |
| `npm run verify:live` | **fullProviderReady=true**（见 §5） | — |
| `npm run test:e2e` | 通过 | **33 tests**（agent-console 12 + landing-page 5 + monochrome-redesign 14 + theme 2） |
| `npm run test:agent-console` | 通过 | 12 tests |
| `npm audit --audit-level=high` | 通过 | 1 low（`tsx` 下 esbuild dev-only，无 high/critical） |
| `git diff --check` | 通过 | — |
| `git worktree list` | 仅一条 worktree | — |

E2E 覆盖（不删减任何原有用例）：逐步澄清→确认后生成、刷新恢复、跨路由后台完成、探索 Marker 联动与「以此规划」独立会话、足迹真实日历/筛选/地图、行程保存/完成/足迹写入、无 Key 地图降级、legacy 路由重定向、light/dark token 与主题持久化（白天/黑夜/跟随系统）、侧栏 280/72px 展开折叠、左侧历史、四档视口 14 条路由无横向溢出、icon-only 可访问名、drawer Escape 与焦点恢复、移动端 Composer 不被底部导航遮挡。

## 4. 截图（绝对路径）

`/Users/soda/Code/travel/docs/acceptance/screenshots/monochrome-redesign/` 下 14 张：

```text
landing-light-1440x900.png        landing-dark-390x844.png
agent-sidebar-expanded-1280x720.png  agent-sidebar-collapsed-1280x720.png
agent-progressive-question-390x844.png  agent-detailed-guide-1440x900.png
explore-map-results-1440x900.png   explore-mobile-results-390x844.png
footprint-768x1024.png             trips-list-1280x720.png
trip-detail-1440x900.png           settings-light-1280x720.png
settings-dark-1280x720.png         place-detail-768x1024.png
```

迁移前基线（临时、不提交）：`/Users/soda/Code/travel/test-results/baseline-monochrome/`。

## 5. live provider 状态（不含任何秘密）

`npm run verify:live` 真实调用结果（退出码 0，`fullProviderReady: true`）：

- Supabase catalog：200，精选地点 99+，南锣鼓巷 curated 命中。
- 高德：weather 200（providerStatus=1）、places-search curated 命中 + 10 条 POI。
- 灵感检索：`serper`，5 篇文章，safeLinks / summariesBounded 均通过。
- intent / LLM：`deepseek`，schemaVersion `planning-intent.v1`，destinationQuery=南锣鼓巷；guide schema 通过。
- Travel Agent V2：200、`agent-turn.v2` / `guide`、hasDetailedGuide、verificationOk、hasSourceAudit、provider=`deepseek`、model=`deepseek-chat`、generationSource=`ai`、mapState=`live`（真实高德路线）。

未把真实服务替换为 fixture；视觉重构未使 live 链路降级。

## 6. 浏览器人工路径结果（自动 sweep，每页检查 console error / unhandled rejection / 横向溢出）

全部 OK：`/`、`/login`、`/app`、`/app/explore`、`/app/explore?tab=inspiration`、`/app/explore?tab=footprint`、`/app/trips`、`/app/settings`、`/places/nanluoguxiang`、`/privacy`、`/terms`、`/sources`、`/feedback`、`/admin/places`；`/app` night 主题刷新后 `data-theme=night` 保持且无溢出。

## 7. 删除的旧视觉代码与保留的功能契约

删除（Task 10，`src/index.css` 3245 行 → 约 2700 行）：
- 19 组针对 Tailwind class 字符串的 `:root[data-theme="night"]` `!important` 覆盖（工作台 + 营销两段）；`!important` 仅剩 `prefers-reduced-motion` 规范块。
- 马卡龙彩色统计宫格（`.place-grid` 4n 粉/黄/绿/蓝、`.footprint-stat` 四色、`.footprint-aside` 黄蓝面板、`.settings-count-card` 三色）。
- 蓝绿/黄油渐变（`.place-detail-hero`、`.auth-page-note`、`.brand-mark`、`.marketing-shell` 三层径向渐变、route-journey aurora 彩色光斑→中性低透明）。
- 旧 landing 漂浮卡片/装饰与 `!important` 响应式；TSX 侧 `#20B8E8/#2FA66A/#F5FBFF/#12201F/#586B69/#101514/#087A9D/#EAF8FC`、`gradient-to-tr`、`rounded-3xl`、`shadow-2xl` 扫描为 **0 匹配**。

保留的例外（记录于 `docs/compatibility/deletion-candidates.md`）：`route-journey-*` SVG 路线动画与响应式适配（E2E 依赖）、reduced-motion `!important`、仍被引用的旧布局类（`.place-detail-*`、`.footprint-*`、`.auth-page-*`、`.planner-*` 等，全部由旧变量体系驱动、light/dark 均成立）。

保留的功能契约：`/travel-agent`、`/llm-proxy`、`/amap-proxy`、`/places-search`、`/inspiration-search` 请求/响应结构未动；planning state / conversation / message / guide run / trip / visit record 数据模型未动；Supabase migration、RLS、Edge Function secrets、远端部署未动；逐步澄清→确认后生成、后台运行、会话恢复、探索「以此规划」独立会话、行程完成写足迹、真实坐标过滤与 `live/estimated/unavailable` 地图状态、无 Key 降级文案全部保持；所有 `data-testid`、ARIA 文案与兼容路由未删除。

## 8. 设计验收要点

- 公开页（首页/登录/合规）：ElevenLabs 式编辑排版（暖白 `#F7F7F5`、clamp 至 68px 轻字重大标题、真实 PlanningComposer、首屏右侧账号面板、细边框）。
- 登录后（Agent/探索/足迹/行程/设置/管理）：DeepSeek Harness 式工作台（左侧 280/72px 侧栏、会话历史在左、单一 focus 冷色、控件 8px/面板 12px/重点容器 16px、默认无阴影、Composer 一层低透明阴影）。
- 主题：白天 / 黑夜 / 跟随系统三态，`--qn-*` token 驱动，持久化；地图、真实照片、天气与语义状态保留颜色。
- 响应式：390×844、768×1024、1280×720、1440×900 无横向溢出；移动端历史为左侧 drawer（Escape/遮罩/焦点恢复），底部导航不遮挡 Composer。
- 无障碍：icon-only 按钮全部有可访问名；drawer/modal 焦点管理；reduced-motion 关闭位移与持续动画。

## 9. 客观外部阻塞

无。所有自动命令、真实服务验证、E2E、截图与人工路径均通过；未请求任何新权限、私钥或远端部署授权。未 push、未创建 PR、未执行数据库 migration 或 Edge Function 部署。
