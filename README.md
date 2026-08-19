# 去哪玩 · AI 旅行规划 Agent

英文仓库名：`travel-ai-agent`

面向本地与周末出行的智能规划网站，当前以北京作为首发城市，后续可扩展到全国。项目通过意图路由、受限 Plan-and-Execute、精选 POI、高德地图与天气、公开攻略搜索和可信规则降级，生成可核验、可调整的行程攻略。

## 本地开发

```bash
npm install
npm run dev
```

## 验证

```bash
npm run harness
npm run build
npm audit --audit-level=high
```

详细产品与 Agent 架构见：

- [`docs/superpowers/specs/2026-07-12-beijing-weekend-planning-agent-design.md`](docs/superpowers/specs/2026-07-12-beijing-weekend-planning-agent-design.md)
- [`docs/DATABASE_AND_API.md`](docs/DATABASE_AND_API.md)
- [`docs/LAUNCH_CHECKLIST.md`](docs/LAUNCH_CHECKLIST.md)
