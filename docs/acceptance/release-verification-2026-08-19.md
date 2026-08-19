# 去哪玩 GitHub 发布前最终验收（2026-08-19）

工作区：`/Users/soda/Code/travel`；唯一 Git worktree；未将 `.env.local`、`apikey.txt` 或本地工具状态纳入版本控制。

## 自动验收

| 命令 | 结果 |
|---|---|
| `npm run harness` | 通过：104 个精选地点、240 个打包 OSM POI、24,227 个完整 OSM POI |
| `npm test` | 通过：57 个文件、156 个测试 |
| `npm run build` | 通过：TypeScript 与 Vite 生产构建成功 |
| `npm run test:agent-console` | 通过：16 个 Agent 核心流程测试 |
| `npm run test:e2e` | 通过：38 个浏览器端到端测试 |
| `npm run verify:live` | 通过：`fullProviderReady=true` |
| `npm audit --audit-level=high` | 通过：无 high/critical；1 个开发依赖 low 风险提示 |
| 严格 TypeScript / `git diff --check` | 通过 |

## 真实服务链路

- Supabase 地点目录：HTTP 200；北京 curated 记录 99 条。
- 高德天气、POI 与路线：HTTP 200；最终地图状态 `live`。
- Serper：检索成功，5 条安全来源链接，摘要长度受限。
- DeepSeek intent：HTTP 200，`planning-intent.v1`，没有进入 fallback。
- DeepSeek guide：HTTP 200，provider=`deepseek`、model=`deepseek-chat`、结构化攻略 Schema 有效。
- Travel Agent：HTTP 200，`agent-turn.v2`，generationSource=`ai`，攻略验证通过。
- 最终契约：planSession 与顶层来源一致；sourceAudit ID 唯一；无 rules 伪装、无未核验地图文案、无协议枚举泄漏。

首次运行真实验收时 Supabase TLS 连接发生 `ECONNRESET`。对同一 REST 端点连续探测 3 次均返回 200，随后完整 `verify:live` 通过，判断为瞬时网络连接重置，没有修改 Key 或运行时配置。

## 浏览器覆盖

- 渐进式问询在必要字段确认前不显示攻略生成链。
- 完整会话和后台生成可跨刷新、跨 SPA 路由恢复。
- 高德自由出发地检索、探索 Marker 与“以此规划”流程可用。
- 足迹真实日期、地图状态和旧入口合并路径可用。
- 390×844、768×1024、1280×720、1440×900 无横向溢出。
- 浅色/深色主题、移动端历史抽屉、无障碍名称和底部导航遮挡检查通过。

## 发布材料

- README 已包含产品功能、界面截图、Agent 架构、技术栈、公开环境变量、服务端 Secrets、Supabase 部署与验收命令。
- AI 生成架构图保存为 `docs/assets/travel-agent-architecture.png`，不含真实密钥或第三方 Logo。
- Contributor 设置为 GitHub 用户 `soda576`。
