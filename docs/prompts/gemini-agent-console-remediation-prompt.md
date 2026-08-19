# Gemini 实施提示词：Agent Console 生产验收修复

下面整段内容可以直接复制给 Gemini。不要删减“工作区保护”“执行顺序”和“完成定义”。

---

你现在负责修复 `/Users/soda/Code/travel` 的 Travel Agent Console。这个项目已经实现了大量功能，你的任务是兼容现有代码完成生产验收修复，不是重写项目，也不是制作新的演示页面。

## 开始前必须阅读

按顺序完整阅读：

1. `/Users/soda/Code/travel/AGENTS.md`
2. `/Users/soda/Code/travel/docs/superpowers/specs/2026-08-11-agent-console-remediation-design.md`
3. `/Users/soda/Code/travel/docs/superpowers/plans/2026-08-11-agent-console-remediation.md`
4. `/Users/soda/Code/travel/docs/superpowers/plans/2026-08-11-travel-agent-console-master-plan.md`
5. `/Users/soda/Code/travel/docs/acceptance/agent-console-final-acceptance.md`

如果文档与代码冲突，以当前代码事实、`AGENTS.md` 的生产约束和 remediation design 为准。不要继续沿用旧验收报告中缺少证据的完成声明。

## 工作区保护

当前仓库不是干净工作区，存在用户自己的无关改动，包括但不限于：

- `.gitignore` 修改；
- `demo-提交文件/` 大量删除；
- `model-evaluation-private/` 删除；
- `public/assets/` 未跟踪内容；
- `supabase/.temp/` 未跟踪内容。

这些内容不属于你的任务。禁止恢复、删除、格式化、暂存或提交这些无关变更。每次提交必须显式列出目标文件，不能使用 `git add .`、`git add -A`、`git commit -am`。禁止使用 `git reset --hard`、`git checkout --`、`git clean` 或任何可能破坏用户数据的命令。

已有功能和旧路由全部保留。若发现疑似无用功能，只在最终报告列入“候选删除清单”，不要自行删除。

## 当前已确认缺陷

你必须修复以下问题，而不是只修侧栏：

1. 折叠侧栏宽度不足，Logo 与展开按钮重叠。
2. `GuideMessageCard` 硬编码北京坐标、评分、营业时间、路线价格和时间，并错误标记 AMap/AI 来源。
3. 会话和行程 `syncToCloud()` 没有接入业务流程，且 Supabase 写入缺少 RLS 必需的 `user_id`。
4. 完成行程只改变状态，不创建足迹，也不会在探索地图出现。
5. 历史攻略刷新后丢失 PlanSession；Markdown 显示为 `####`、`**` 原始文本；多条攻略可能共用最新方案。
6. `/app/explore` 没有需求中的真实地图、搜索定位、结果侧栏和足迹标记。
7. 用户点击停止后仍可能进入规则 fallback 并追加回复；调用方 signal 会让内部 15 秒超时失效。
8. `attachmentService.processLink()` 没有接到聊天界面，小红书等链接只是普通文字。
9. 768 和 390 视口无法访问历史对话。
10. 设置页只检查环境变量，却宣称“实时运行监测/服务就绪”。
11. 现有 `scripts/console-e2e.test.ts` 是 service-level Vitest，不是真实浏览器 E2E；终验报告缺少四档截图。

## 核心原则

- 不得编造坐标、评分、营业时间、价格、天气或路线。
- 只有真实高德响应的数据可以标记 `amap`。
- 规则方案必须标记 `rules`，估算路线必须明确显示“本地估算”。
- 没有真实坐标就不调用路线搜索，显示可解释的无坐标状态。
- 未登录继续 localStorage 可用；登录后必须真实同步 Supabase，并在刷新或重新登录后恢复。
- 所有云端用户数据写入都必须携带当前 `auth.user.id`，满足 RLS。
- 用户主动取消不等于网络失败：取消后不得生成 fallback 回复。
- 小红书、公众号、博客链接只保存 URL、用户粘贴文本和合规摘要，不抓取全文或未授权图片。
- 不暴露或打印任何私密 API Key。
- 不为了测试通过而删除功能、隐藏错误、降低类型约束或写静态假页面。

## 执行方式

严格按 `docs/superpowers/plans/2026-08-11-agent-console-remediation.md` 的 Task 1 到 Task 12 顺序执行。

每个 Task 都必须：

1. 先写会失败的回归测试；
2. 运行目标测试并确认失败原因与缺陷一致；
3. 实现最小、兼容的修复；
4. 运行目标测试和 `npm run build`；
5. 检查 `git diff --check` 和 `git status --short`；
6. 只暂存本 Task 的文件；
7. 单独提交；
8. 在执行日志记录提交号、测试命令、结果和遗留风险。

不要跳过 RED 测试，也不要把多个 Task 合并成一个巨大提交。如果实际文件名与计划略有不同，可以根据当前代码调整，但必须保持接口职责和验收目标一致，并在报告中说明。

## 特别实现要求

### 攻略与地图真实性

删除 `GuideMessageCard` 中生成默认 Place 的硬编码适配器。建立纯 `GuideMapModel` 转换层，只消费 PlanSession 中已有且可核验的坐标和路线。上海、南京等目的地在没有坐标时绝不能显示北京路线。

### 历史攻略

每条 guide message 必须携带自己的 `planSessionId` 和兼容的 `planSessionSnapshot`。刷新、切换会话、多条历史攻略都必须恢复正确。Markdown 使用安全渲染器，禁止原始 HTML。

### 云同步

同步范围必须包括：

- conversations；
- conversation_messages；
- conversation_attachments；
- trips；
- trip_items。

按外键顺序写入，显式映射 camelCase/snake_case，所有表写入携带 `user_id`。本地写入先成功；云端失败保留本地并展示 sync error。登录后执行 pull-and-merge，不能让旧云端数据覆盖更新的本地内容。

### 行程与足迹

完成整个行程必须根据有效 `placeId` 去重创建足迹，重复点击幂等。完成后 `/app/explore` 出现 visited marker 或无地图时的已去列表。没有 `placeId` 的节点明确跳过，不得伪造地点。

### 探索页

保留现有 InspirationFeed 和足迹能力，新增默认“地图探索”体验。桌面为地图主区 + 右侧结果栏；平板/手机为地图/结果切换。搜索“北京故宫”必须得到真实候选、来源和复核状态。未配置地图时仍能用列表完成搜索和规划。

### 停止生成

组合调用方 AbortSignal 与 15 秒超时。用户取消抛出专用取消错误，不调用 fallback，不追加错误或助手回复；超时、网络、5xx、schema 失败才进入规则 fallback。晚到结果不得写入已经取消的对话。

### 侧栏与历史抽屉

折叠态 Logo 与切换按钮边界不能相交，点击目标至少 44×44。`lg` 以下必须提供历史记录抽屉，支持新建、选择、重命名和删除，具备 Escape、焦点恢复和可访问标签。

### 服务状态

环境变量存在只能表示“已配置”，不能表示实时可用。状态至少区分 `not_configured`、`checking`、`ready`、`degraded`、`unknown`。没有安全探活接口时显示“已配置，尚未实时探活”。

## 必须新增的真实浏览器验收

安装并使用 Playwright，新增：

- `playwright.config.ts`；
- `tests/e2e/agent-console.spec.ts`；
- `npm run test:agent-console`；
- `scripts/capture-agent-console-screenshots.mjs`。

浏览器测试至少覆盖：

1. 折叠和展开侧栏，Logo 与按钮 bounding box 不相交；
2. 生成攻略后刷新，结构化攻略与保存按钮仍存在；
3. 两段历史攻略分别保持自己的目的地和时间轴；
4. 粘贴链接、上传资料、删除附件；
5. 点击停止后没有 fallback 回复；
6. 保存行程、勾选节点、完成整个行程、探索页出现足迹；
7. 搜索“北京故宫”并定位结果；
8. 390×844 和 768×1024 打开历史抽屉；
9. 无 Key 模式仍能生成规则方案，且来源标记真实；
10. 页面没有 console error、unhandled rejection 或横向滚动。

必须生成并保留这些截图：

- `docs/acceptance/screenshots/agent-console/home-1440x900.png`
- `docs/acceptance/screenshots/agent-console/console-1280x720.png`
- `docs/acceptance/screenshots/agent-console/explore-768x1024.png`
- `docs/acceptance/screenshots/agent-console/console-390x844.png`
- 折叠侧栏状态截图；
- 完成行程后探索足迹截图。

## 最终验证

全部实现完成后，从新鲜终端依次运行：

```bash
npm run harness
npm test
npm run build
npm audit --audit-level=high
npm run verify:live
npm run test:agent-console
npm run screenshots:agent-console
```

如果任何命令失败，不得宣布完成。先定位根因、修复、重新运行完整验证。

检查最终 Git 范围，确保没有提交用户现有无关变更。不要推送远程、不要创建 PR，除非用户另行明确授权。

## 最终交付报告

更新：

- `docs/acceptance/agent-console-remediation-checklist.md`
- `docs/acceptance/agent-console-final-acceptance.md`

报告必须列出：

- 每个 Task 的提交号；
- 每条验证命令、退出码和测试数量；
- live-provider 的服务名称和状态，但不含 Key；
- 浏览器核心路径结果；
- 四档截图的真实路径；
- 云同步和无 Key 降级状态；
- 数据数量和来源；
- 客观已知限制；
- 候选删除清单，但不执行删除。

不能写“没有任何问题”“全部生产就绪”等无法由证据支持的句子。只有全部 P0/P1 修复、完整命令通过、截图存在、浏览器闭环通过时，才能标记 `Production Ready`。否则明确写 `Acceptance Failed` 并列出阻断项。

现在开始执行。先输出你读取到的当前 HEAD、dirty worktree 保护清单、Task 1 的 RED 测试计划，然后直接实施，不需要再向用户重复确认已批准的修复范围。

---
