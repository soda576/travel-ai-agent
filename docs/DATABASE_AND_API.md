# 「去哪玩？」数据库与 API 接入设计

## 当前版本与上线版路径

当前前端支持两种模式：

1. 未配置 Supabase 时，自动使用浏览器 `localStorage` 降级，方便本地开发和基础验收。
2. 配置 Supabase 后，认证、想去、足迹、照片和偏好都走云端数据。

本地降级数据键：

- `qunawan.preferences`：当前城市、常用出发地、偏好。
- `qunawan.wishlist`：想去清单。
- `qunawan.visits`：去过记录、笔记、照片本地预览 URL。
- `qunawan.auth.users`：本地账号。
- `qunawan.auth.session`：本地登录态。

本地账号没有真实安全能力，不能用于生产。上线版必须配置 Supabase。

## Supabase 迁移

仓库已包含：

```text
supabase/migrations/202606170001_initial_schema.sql
supabase/migrations/202606170002_storage.sql
supabase/migrations/202606170003_ai_and_poi.sql
supabase/migrations/202607060001_plan_feedback.sql
supabase/seeds/beijing_core.sql
supabase/functions/amap-proxy/index.ts
supabase/functions/places-search/index.ts
supabase/functions/llm-proxy/index.ts
supabase/functions/inspiration-search/index.ts
```

执行顺序：

```bash
supabase link --project-ref <project-ref>
supabase db push
supabase db execute --file supabase/seeds/beijing_core.sql
supabase functions deploy amap-proxy
supabase functions deploy places-search
supabase functions deploy llm-proxy
supabase functions deploy inspiration-search
supabase secrets set AMAP_WEB_SERVICE_KEY=<your-amap-key>
supabase secrets set LLM_PROVIDER=deepseek
supabase secrets set DEEPSEEK_API_KEY=<your-deepseek-key>
```

## 推荐数据库表

生产版建议使用 Postgres/Supabase/自建后端，核心表如下：

```sql
create table users (
  id uuid primary key,
  email text unique not null,
  nickname text not null,
  avatar_url text,
  home_city_id text default 'beijing',
  created_at timestamptz not null default now()
);

create table cities (
  id text primary key,
  name text not null,
  country text not null,
  region text,
  center_lat numeric not null,
  center_lng numeric not null,
  timezone text not null,
  currency text,
  language text not null,
  is_enabled boolean not null default false
);

create table places (
  id text primary key,
  city_id text references cities(id),
  name text not null,
  district text not null,
  address text not null,
  lat numeric,
  lng numeric,
  categories text[] not null,
  tags text[] not null,
  description text not null,
  recommendation text not null,
  best_for text[] not null,
  suitable_weather text[] not null,
  suitable_time text[] not null,
  estimated_duration_hours numeric not null,
  estimated_cost_level text not null,
  estimated_cost_text text not null,
  indoor_outdoor text not null,
  crowd_level text not null,
  reservation_required boolean not null default false,
  opening_hours_text text not null,
  photo_url text,
  nearby_place_ids text[] default '{}',
  is_hidden_gem boolean default false,
  is_date_friendly boolean default false,
  is_family_friendly boolean default false,
  is_night_friendly boolean default false,
  updated_at timestamptz not null default now()
);

create table wishlist_items (
  id uuid primary key,
  user_id uuid references users(id),
  place_id text references places(id),
  city_id text references cities(id),
  note text,
  tags text[],
  added_at timestamptz not null default now(),
  unique(user_id, place_id)
);

create table visit_records (
  id uuid primary key,
  user_id uuid references users(id),
  place_id text references places(id),
  city_id text references cities(id),
  visited_at date not null,
  companion text,
  note text,
  photo_urls text[],
  rating int,
  mood_tags text[],
  cost numeric,
  would_go_again boolean,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table inspiration_items (
  id uuid primary key,
  user_id uuid references users(id),
  source text not null,
  source_url text,
  title text not null,
  summary text,
  place_names text[],
  tags text[],
  image_url text,
  rights_note text not null,
  created_at timestamptz not null default now()
);
```

### 计划会话与反馈

`202607060001_plan_feedback.sql` 新增：

- `plan_sessions`：保存用户最近一次计划的城市、出发地、日期、同行人、预算、主题、候选地点、已选地点、时间轴、交通方案、来源审计和更新时间。
- `feedback_items`：保存地点信息、路线、天气、图片授权、计划质量和服务配置反馈。

未配置 Supabase 时，前端使用 `localStorage` fallback：

- `qunawan.plan_session`
- `qunawan.feedback_items`

配置 Supabase 后，服务层会尝试同步到 `plan_sessions` 和 `feedback_items`；失败时不阻断主流程。

上线增强表：

- `poi_cache`：高德 POI 搜索候选缓存，供人工审核。
- `place_sources`：地点来源、图片授权和人工校验记录。
- `guide_runs`：AI 生成记录、输入上下文、模型、token 和失败原因。
- `llm_settings`：模型 provider、模型名、温度、schema 版本。

## API 接入建议

- 地图数据：接高德地图 Web 服务 API，通过后端代理获取 POI、地理编码、天气、公交/驾车/步行路线和费用估算。
- 公开 POI 候选：可运行 `npm run import:osm:beijing` 从 OpenStreetMap Overpass API 下载北京旅游/文化/公园候选点；这些数据必须保留 `© OpenStreetMap contributors` 和 Open Database License 署名，并在人工复核前保持 `curationStatus: "needsReview"`。
- 地图显示：接高德地图 JS API 2.0，在浏览器中显示真实底图并绘制路线。Web 服务 Key 与 Web JS Key 是不同类型的高德 Key。
- 天气：可用高德天气、和风天气或自建天气代理。
- 灵感搜索：不要爬取小红书。建议接合规搜索服务或站内用户主动导入，后端只保存摘要、链接、用户备注和获得授权的图片。
- 图片：用户上传图应进入对象存储，如 S3、OSS、Supabase Storage。
- 大模型：通过 `llm-proxy` Edge Function 调用 DeepSeek/OpenAI/Qwen 兼容接口，API Key 只放后端环境变量。

## 前端环境变量

`.env.example` 已预留：

```text
VITE_AMAP_JS_KEY=
VITE_AMAP_SECURITY_JS_CODE=
VITE_WEATHER_API_ENDPOINT=
VITE_INSPIRATION_SEARCH_ENDPOINT=
VITE_API_BASE_URL=
VITE_LLM_PROVIDER=
```

生产时建议改为 `VITE_API_BASE_URL` 指向后端，由后端统一调用地图、天气、搜索和图片存储。

## MCP 与真实数据

MCP 不是地图或攻略数据库。它用于让 AI 应用连接数据源、工具和工作流。对于本项目，推荐的数据链路是：

```text
浏览器
  ├─ 高德 JS API：真实底图、路线绘制、缩放与控件
  └─ Supabase Edge Functions
       ├─ 高德 Web 服务：POI、坐标、天气、路线、打车费用估算
       ├─ 合规搜索服务：标题、摘要、来源链接、授权图片
       └─ DeepSeek Tool Calls：选择并调用上述工具，整理为攻略 JSON
```

如果未来需要同时服务 ChatGPT、Claude、Codex 等 MCP Client，可以再增加一个远程 MCP Server，把以下内部能力暴露为工具：

- `search_places(query, city)`
- `get_place_details(place_id)`
- `plan_route(origin, destination, mode)`
- `get_weather(adcode, date)`
- `search_inspiration(query)`

网站自身无需为了使用真实地图而依赖第三方 MCP Server，直接调用官方 API 更稳定，也更容易管理配额、缓存和隐私。

官方依据：

- [Model Context Protocol 简介](https://modelcontextprotocol.io/docs/getting-started/intro)
- [高德地图 JS API 2.0 路线规划](https://lbs.amap.com/api/javascript-api-v2/guide/services/route)
- [高德 Web 服务路径规划](https://lbs.amap.com/api/webservice/guide/api/direction)
- [DeepSeek Tool Calls](https://api-docs.deepseek.com/guides/tool_calls)

## 小红书与网页灵感

- 小红书链接不会被自动抓取。用户需要粘贴分享文本、标题或自己有权使用的正文。
- 普通网页是否能读取取决于来源授权、robots、登录和内容许可；后端只应保留摘要、来源 URL 与可授权图片。
- `inspiration-search` 当前仍是合规搜索接口占位实现，配置真实搜索供应商前必须在 UI 标记为本地规划摘要。
