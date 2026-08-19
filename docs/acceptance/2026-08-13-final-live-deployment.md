# travel-agent V2 部署核验记录

日期：2026-08-14
范围：最终 Explore → 规划交接修复；本记录不包含任何 URL、项目引用、密钥或凭据值。

## 迁移与部署

- 本地发现 11 个既有迁移文件；本轮没有新增、修改或推送 migration。
- 已安装 Supabase CLI 2.114.0，并保持凭据文件及 `.env.local` 不进入 Git。
- 远端 REST 只读审计确认 `places`、`visit_records`、`guide_runs`、`plan_sessions`、`conversations`、`conversation_messages`、`trips`、`trip_items`、`feedback_items` 均返回 HTTP 200；当前不需要重复执行数据库迁移。
- Supabase Management API 恢复后已成功 link 当前项目，并部署新版 `travel-agent` 与配套 `llm-proxy`。CLI 生成的 `supabase/.temp/` 已加入 Git 忽略。
- `migration list --linked` 的 PostgreSQL 直连仍被远端中断；由于 9 张关键表的 REST 只读审计均为 200，本轮没有盲目执行 `db push`。
- 首次真实 bundling 发现 `travel-agent/index.ts` 条件表达式缺少空分支；修复后重新 bundle 与部署成功。

## 严格线上核验

`verify:live` 的目录、地点、搜索、意图、LLM、高德天气/POI 和 `travel-agent` 均返回 HTTP 200。线上 Agent 返回 `agent-turn.v2`、`kind: guide`、`detailedGuide`、`verification.ok=true`、`provider=deepseek`、`generationSource=ai` 与 `mapState=live`。

详细攻略提示补全了嵌套 JSON 契约；服务端会用已核验输入覆盖日期、天气、路线、来源审计和 evidence ID，避免模型改写高德事实。复杂写作调用单独使用 45 秒有界超时。严格结果为：`basicFallbackReady=true`、`serperProviderVerified=true`、`fullProviderReady=true`。

## 本地证据

- worktree 通过受忽略的 `.env.local` 链接复用项目运行配置；未复制、提交或输出任何密钥。
- 设置页真实探测显示 Supabase、高德 Web 服务代理和 LLM 均为“已配置 · 在线”；Edge Function 冷启动探测增加一次有界重试，避免 4 秒首次超时造成误报。
- 探索页已加载高德底图、版权信息和 8 个真实坐标 Marker；无坐标地点仍明确降级，不向地图发送 mock/estimated 坐标。
- `npm run harness` 通过：104 个精选地点、240 个打包 OSM 候选、24,227 条完整 OSM 记录。
- Vitest 53 个文件、132 个测试通过；Playwright 18/18 通过；生产构建通过；高等级安全审计通过（仅剩 1 个 low）。
- 浏览器真实会话确认页面收到 HTTP 200 NDJSON，结果为 `deepseek/deepseek-chat`、AI 生成、详细攻略校验通过和高德实时路线。
- 浏览器证据：`docs/acceptance/screenshots/config-repair-2026-08-13/explore-amap-configured.png`、`settings-services-online.png` 与 `live-agent-ai-amap-guide.png`。
