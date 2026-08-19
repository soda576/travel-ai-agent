# 去哪玩 · AI Travel Agent

面向城市周末出行的可信 AI 旅行规划网站。用户只需说出目的地，Agent 会逐步补全同行人数、日期、出发地、交通方式、预算和偏好，再结合真实地点、天气、路线与公开攻略来源，生成可核验、可保存的结构化行程。

当前以北京为首发城市，内置 104 个精选地点、240 个轻量 OSM 候选，以及 24,227 条可搜索的北京 OSM POI 数据。

## 产品能力

- **渐进式规划对话**：缺少必要条件时逐项询问，确认完成后才启动攻略生成。
- **可信地点与地图**：精选地点、OpenStreetMap 与高德 POI 分层检索；只有真实坐标和真实路线才进入高德地图。
- **多来源攻略研究**：通过服务端调用合规搜索、天气、路线和 LLM，保留来源 URL 与审计状态。
- **结构化攻略**：输出日期天气、日程时间轴、交通方案、预算建议、预约提醒、备选方案和地图状态。
- **诚实降级**：DeepSeek、搜索或地图不可用时明确显示 rules fallback，不用 mock 坐标或虚构事实伪装成功。
- **会话与后台恢复**：规划状态、历史会话和生成任务可跨路由恢复。
- **探索与足迹**：地图 Marker、地点搜索、以此规划、真实月份日历、日期筛选和访问记录。
- **登录与云端同步**：Supabase Auth、行程、收藏、足迹与反馈；未配置时提供明确的本地开发降级。
- **响应式与主题**：桌面、平板、手机布局，以及完整的浅色/深色主题。

## 界面展示

### 网站首页

![去哪玩网站首页](docs/acceptance/screenshots/final-audit-2026-08-17/01-landing-light-1440x900.png)

### 渐进式 Agent 规划

![渐进式旅行规划](docs/acceptance/screenshots/final-audit-2026-08-17/03-agent-new-guide-1280x720.png)

### 探索地图与地点 Marker

![探索地图与地点 Marker](docs/acceptance/screenshots/final-audit-2026-08-17/04b-explore-search-marker-1440x900.png)

### 足迹与响应式布局

![足迹页面](docs/acceptance/screenshots/final-audit-2026-08-17/05-footprint-768x1024.png)

## Agent 架构

![去哪玩 Travel Agent 架构](docs/assets/travel-agent-architecture.png)

项目采用 **单 Orchestrator 调度多个职责明确的 Specialist Agent**，而不是让多个模型自由对话：

1. `Requirement Agent` 合并用户输入与当前会话状态，并判断缺失字段。
2. `Clarification Agent` 为缺失字段生成结构化选项、日历或地点搜索交互。
3. `Research Agent` 通过服务端搜索公开攻略摘要和来源链接。
4. `Place Verification Agent` 使用精选库、OSM 与高德 POI 核验地点及坐标。
5. `Weather & Route Agent` 获取对应日期天气和真实交通路线。
6. `Guide Writer Agent` 将已确认输入与已核验事实组织为固定 JSON Schema。
7. `Guide Verifier Agent` 校验地点白名单、来源、预约、价格、营业时间和地图契约。
8. `Orchestrator` 统一生成来源、模型、地图状态、来源审计和最终回复；任一外部能力失败时进入明确的规则降级。

核心链路：

```text
React Web Client
  -> Supabase Edge Function: travel-agent
       -> Requirement / Clarification
       -> Research -> inspiration-search -> Serper
       -> POI Verification -> places-search / amap-proxy
       -> Weather & Route -> amap-proxy
       -> Guide Writer -> llm-proxy -> DeepSeek
       -> Guide Verifier -> JSON Schema + Source Audit
  <- NDJSON progress events + verified guide
```

浏览器不会直接持有 DeepSeek、高德 Web Service 或搜索服务的私钥。所有私密外部 API 调用均经过 Supabase Edge Functions，数据库访问由 Supabase Auth 与 RLS 控制。

## 技术栈

- React 19、TypeScript、Vite、React Router
- Tailwind CSS、CSS Variables、Lucide Icons
- Vitest、Playwright
- Supabase Auth、Postgres、Storage、Edge Functions
- 高德 JS API 与高德 Web Service API
- DeepSeek OpenAI-compatible API
- Serper 合规搜索
- OpenStreetMap POI 数据

## 本地运行

环境要求：Node.js 20+、npm。

```bash
git clone https://github.com/soda576/travel-ai-agent.git
cd travel-ai-agent
npm install
cp .env.example .env.local
npm run dev
```

浏览器访问 `http://localhost:5173`。没有配置外部服务时，应用会进入明确标注的本地/规则降级模式；该模式适合开发，不代表生产服务验收通过。

## API Key 与环境变量

不要把真实 Key 写入源码、README、`apikey.txt` 或提交到 Git。浏览器可公开配置放在被忽略的 `.env.local`，服务端私钥使用 Supabase Secrets。

### 前端公开配置：`.env.local`

| 变量 | 用途 | 是否必需 |
|---|---|---|
| `VITE_SUPABASE_URL` | Supabase 项目 URL | 生产必需 |
| `VITE_SUPABASE_ANON_KEY` | Supabase 公共 anon key | 生产必需 |
| `VITE_API_BASE_URL` | Edge Functions 基础地址，通常为 `<SUPABASE_URL>/functions/v1` | 生产必需 |
| `VITE_AMAP_JS_KEY` | 高德 JS API Key，用于浏览器地图渲染 | 地图必需 |
| `VITE_AMAP_SECURITY_JS_CODE` | 高德 JS API 安全密钥 | 地图必需 |
| `VITE_WEATHER_API_ENDPOINT` | 天气代理地址；通常复用 `amap-proxy` | 可选 |
| `VITE_INSPIRATION_SEARCH_ENDPOINT` | 攻略搜索代理地址 | 可选 |
| `VITE_LLM_PROVIDER` | LLM 提供方，例如 `deepseek` | AI 必需 |
| `VITE_SITE_URL` | 本地或线上站点地址 | 推荐 |

### 服务端 Secrets

| Secret | 用途 |
|---|---|
| `AMAP_WEB_SERVICE_KEY` | 高德 POI、地理编码、路线和天气 |
| `LLM_PROVIDER` | 默认 LLM 提供方 |
| `DEEPSEEK_API_KEY` | DeepSeek 模型调用 |
| `DEEPSEEK_MODEL` | 可选模型名，默认 `deepseek-chat` |
| `SEARCH_API_KEY` | Serper 等搜索服务 |
| `STORAGE_ACCESS_KEY` / `STORAGE_SECRET_KEY` | 使用外部对象存储时配置 |

示例命令只使用占位值：

```bash
npx supabase link --project-ref <PROJECT_REF>
npx supabase secrets set AMAP_WEB_SERVICE_KEY=<YOUR_AMAP_WEB_SERVICE_KEY>
npx supabase secrets set LLM_PROVIDER=deepseek
npx supabase secrets set DEEPSEEK_API_KEY=<YOUR_DEEPSEEK_API_KEY>
npx supabase secrets set SEARCH_API_KEY=<YOUR_SEARCH_API_KEY>
```

高德 **JS API Key** 与 **Web Service Key** 是两种不同凭证：前者可作为浏览器公开配置，后者只能存放在服务端 Secret。

## Supabase 部署

```bash
npx supabase link --project-ref <PROJECT_REF>
npx supabase migration list --linked
npx supabase db push --dry-run
npx supabase db push

npx supabase functions deploy amap-proxy
npx supabase functions deploy places-search
npx supabase functions deploy inspiration-search
npx supabase functions deploy llm-proxy
npx supabase functions deploy travel-agent
```

迁移、表结构、RLS 与服务说明见 [数据库与 API 文档](docs/DATABASE_AND_API.md)。部署前请确认远端 Secrets 已配置；本地 `.env.local` 不会自动同步到 Edge Functions。

## 验收

```bash
npm run harness
npm test
npm run build
npm run test:agent-console
npm run test:e2e
npm run verify:live
npm audit --audit-level=high
```

- `harness` 检查精选地点、轻量 POI、完整 OSM 索引和上线元数据。
- `test:e2e` 覆盖渐进式对话、会话恢复、探索 Marker、足迹、响应式和深色主题。
- `verify:live` 验证 Supabase、高德、Serper、DeepSeek 与 Travel Agent 的真实服务链路；失败不会被规则兜底掩盖。

最近验收记录见 [2026-08-19 GitHub 发布前最终验收](docs/acceptance/release-verification-2026-08-19.md)。

## 项目结构

```text
src/
  components/        UI、Agent 卡片、地图和布局
  pages/             首页、规划、探索、行程、设置与合规页面
  services/          浏览器侧服务契约与状态管理
  types/             产品和服务数据类型
supabase/
  functions/         Travel Agent 与外部 API 安全代理
  migrations/        数据库表、RLS 与 Storage 迁移
public/data/          懒加载的开放 POI 数据
tests/e2e/            Playwright 核心用户路径
docs/                 架构、部署、计划与验收材料
```

## 数据与合规

- OpenStreetMap 数据保留 `© OpenStreetMap contributors` 与 ODbL 署名。
- 攻略搜索只保存标题、摘要、来源 URL 和允许使用的图片，不搬运第三方全文。
- AI 输出必须经过结构校验、地点白名单、来源审计和精确事实校验。
- 未经核验的 POI 不会伪装成人工精选地点。
- 用户可删除自己的行程、收藏、足迹与上传内容。

## Contributor

- [soda576](https://github.com/soda576)

## 相关文档

- [Agent 产品设计](docs/superpowers/specs/2026-07-12-beijing-weekend-planning-agent-design.md)
- [数据库与 API](docs/DATABASE_AND_API.md)
- [上线检查清单](docs/LAUNCH_CHECKLIST.md)
- [GitHub 发布前最终验收](docs/acceptance/release-verification-2026-08-19.md)
