# 渐进式旅行 Agent V2 修复实施计划

日期：2026-08-13
依据：`docs/acceptance/2026-08-13-progressive-agent-v2-audit.md`

## 目标与验收口径

把当前流程重构为三个清晰阶段：

1. **条件澄清**：解析输入、展示选项、保存结构化状态；不显示完整执行链，不启动攻略检索与写作。
2. **最终确认**：用户确认目的地、人数、日期、真实出发地和交通后，才创建一次攻略生成任务。
3. **攻略生成**：任务由页面外的运行协调器持有；在 SPA 内切换探索/行程单后仍继续，返回同一会话可恢复真实进度与最终结果。

完成标准：确认前 `/travel-agent` 的攻略生成调用次数为 0；确认后恰好为 1；跨路由返回不丢任务、不重复写消息；“继续”不会覆盖目的地；探索默认首屏为有真实资格的北京核心地标，Marker 数量受控。

## 架构决策

本轮不引入 LangGraph、AutoGen 或自由互聊式多 Agent。继续使用“单 Orchestrator + typed PlanningState + 受约束逻辑 Agent”，原因如下：

- 当前缺陷发生在 React 组件生命周期、运行所有权、会话选择和 POI 分层，不是模型编排能力不足。
- 开源框架不会自动提供浏览器路由切换后的任务续跑，也不会替代 Supabase/localStorage 会话持久化。
- 现有 Requirement、Research、Place Verification、Weather/Route、Writer、Verifier 已有明确边界；先修状态机成本最低、可测试性最好。

若未来要求“关闭浏览器后仍继续生成、跨设备实时恢复”，再单独评估服务端 job queue / durable workflow。Supabase Edge Function 的单次请求不能被假定为永久后台 worker。

## P0：先把错误行为写成可失败测试

### 修改文件

- `src/components/agent/TravelChat.test.ts`
- `src/services/progressivePlanningService.test.ts`
- `src/services/agentRuntimeService.test.ts`
- `tests/e2e/agent-console.spec.ts`

### 新增失败断言

1. 首次输入“我想去南锣鼓巷”后只出现人数问题，不出现 `AgentRunTrace` / “攻略生成进度”。
2. 人数、日期、地点候选、交通、预算、偏好与编辑动作只推进本地 `PlanningState`，不调用 `/travel-agent` 攻略生成链路。
3. 最终确认前不出现 Research、Place Verification、Weather/Route、Writer、Verifier 事件。
4. 点击“确认并生成攻略”后只创建一个运行，且生成链路调用恰好一次。
5. 输入“继续”“接着来”“返回刚才的规划”时保留原 `destination`，恢复下一个未完成字段或已有运行。
6. 用户消息在 DOM 中只出现一次。
7. 出发地占位符不包含“首都师范大学”等验收专用示例。
8. 延迟生成时切到 `/app/explore` 再返回 `/app`：同一 `runId` 仍为 running；完成后结果自动出现一次。
9. 同一会话运行中禁止再次提交最终确认；不同会话互不串状态。
10. 探索默认结果前 10 名包含故宫、天安门、天坛、颐和园等核心地标；不含开放候选噪声；Marker 不超过设定上限。

先运行并记录这些测试失败，再开始实现。删除或改写现有“首次澄清必须显示完整执行链”的错误断言。

## P1：拆开澄清回合与攻略生成回合

### 修改文件

- `src/types/agent.ts`
- `src/services/progressivePlanningService.ts`
- `src/services/agentRuntimeService.ts`
- `src/components/agent/TravelChat.tsx`
- `src/components/agent/AgentTurnMessage.tsx`
- `supabase/functions/travel-agent/contracts.ts`
- `supabase/functions/travel-agent/orchestrator.ts`

### 实现

1. 在 service 层新增明确分发：
   - `advanceClarification(request)`：调用本地 typed reducer，返回 `clarification | confirmation`；不执行 Research/Writer。
   - `generateConfirmedGuide(request)`：仅接受 `action.type === "confirm"` 且 `PlanningState` 完整；调用 `/travel-agent`。
2. 对结构化按钮动作使用本地 reducer，立即持久化并进入下一个问题，避免每一步都等待 75 秒远端超时。
3. 自由文本补充先由确定性 parser 合并；只有无法解释且确有必要时才调用受限的 intent 服务，但 UI 只显示轻量“正在理解输入”，不展示多阶段攻略进度。
4. 服务端 Orchestrator 对未确认状态只返回问题/确认卡，不发 Research、路线、Writer、Verifier 事件。
5. 最终 `confirm` 前再次校验必填字段与真实出发地坐标；不完整则返回 clarification，不能偷跑生成。
6. 修复 continuation 语义：`继续/接着/返回/刚才那个` 在已有状态下是 resume，不得写入 `destination`。
7. 同步修复前端与 Edge Function 两套 parser，增加共享测试向量，防止行为漂移。

### 验证

- P0 的 1–5 项通过。
- 使用请求计数器证明结构化澄清动作没有命中 `/travel-agent`。

## P2：建立页面外的运行协调器与会话恢复

### 新增/修改文件

- 新增 `src/services/agentRunCoordinator.ts`
- 新增 `src/hooks/useAgentRun.ts`
- 修改 `src/types/agent.ts`
- 修改 `src/services/conversationService.ts`
- 修改 `src/pages/ConsoleHomePage.tsx`
- 修改 `src/components/agent/TravelChat.tsx`
- 按需修改 `src/services/cloudSyncService.ts`

### 数据结构

定义 `AgentRunSnapshot`：`runId`、`conversationId`、`messageId`、`phase`、`events`、`startedAt`、`updatedAt`、`resultMessageId`、`error`。`phase` 仅允许 `queued | running | succeeded | failed | cancelled | interrupted`。

### 实现

1. `agentRunCoordinator` 作为模块级单例持有每个会话的 Promise、AbortController、真实事件和订阅者。
2. `TravelChat` 不再拥有请求生命周期，只订阅当前 `conversationId` 的 snapshot。
3. 路由卸载仅取消 UI 订阅，不 abort 任务；返回后立即读取同一 snapshot。
4. 运行完成时由 coordinator 负责：
   - 更新 `PlanningState`；
   - 幂等写入一条 assistant guide 消息；
   - 保存 `resultMessageId`；
   - 通知所有订阅者刷新。
5. 同一会话只允许一个 active run；重复确认返回已有 `runId`，不能重复请求或重复消息。
6. 停止生成通过 coordinator 取消；从其他页面返回后仍可停止。
7. 把轻量 snapshot 写入 localStorage/sessionStorage，支持刷新后诚实显示：
   - 已完成结果可直接恢复；
   - 浏览器整页刷新导致连接丢失时标记 `interrupted` 并提供“重新生成”，不得伪造仍在后台运行。
8. `ConsoleHomePage` 将活动会话 ID 写入 URL（如 `?conversation=<id>`）并同步本地最后活动会话；返回 `/app` 优先恢复该 ID，而不是仅选择排序第一项。
9. 登录用户继续使用 Supabase conversation/messages/planning_state；合并时保持 revision 与更新时间，避免旧云状态覆盖新本地状态。

### 验证

- P0 的 8–9 项通过。
- 人工路径：确认生成 → 立刻进入探索 → 等待 → 返回首页，看到同一进度或最终攻略，无需再次输入“继续”。

## P3：把“思考链”改成真实攻略生成进度

### 修改文件

- `src/components/agent/AgentRunTrace.tsx`
- `src/components/agent/TravelChat.tsx`
- `src/services/deterministicAgentRuntime.ts`
- `supabase/functions/travel-agent/orchestrator.ts`
- `src/components/agent/LocationQuestion.tsx`

### 实现

1. UI 文案改为“攻略生成进度”，明确这是可观察操作状态，不是模型隐藏思维链。
2. 只在用户最终确认后渲染；澄清阶段不创建完整进度卡。
3. 删除 `createPendingAgentEvents` 一次性伪造五个 running 阶段的逻辑。允许一个真实的 `queued`/“已提交生成”状态；后续只显示服务端实际发出的事件。
4. 阶段固定为：检索攻略来源、核验地点、获取天气与路线、生成攻略、最终校验。每阶段显示 provider/source、成功/降级/失败，不能默认全部 running。
5. 规则降级同样只在确认后展示，且明确 `rules`；澄清 reducer 不发 Agent 事件。
6. 出发地占位符改为中性文案：`输入小区、地铁站、商圈、学校或车站`。
7. 删除 `TravelChat` 中重复的用户消息段落。
8. 动态状态使用克制的 `aria-live="polite"`；避免每次字段点击播报五条状态。

### 验证

- P0 的 1、3、6、7 项通过。
- 浏览器截图覆盖：澄清无进度、确认后真实进度、完成/降级状态。

## P4：重做探索默认精选与地图负载

### 新增/修改文件

- 新增 `src/services/featuredPlaceService.ts`（或在现有 place service 中提供单一精选接口）
- 修改 `src/data/places.beijing.ts`
- 修改 `src/types/place.ts`
- 修改 `src/services/placeService.ts`
- 修改 `src/services/poiSearchService.ts`
- 修改 `src/pages/ExplorePage.tsx`
- 修改 `src/components/explore/ExploreMapPanel.tsx`
- 修改 `src/components/explore/ExploreResultsPanel.tsx`
- 若云端字段需要扩展，新增非破坏性 Supabase migration/seed

### 实现

1. 默认进入探索页时不再把“北京”当全文查询；改为 `listFeaturedPlaces(cityId)`。
2. 精选接口必须过滤 `curationStatus === "curated"`，并按明确的 `featuredRank/landmarkTier` 排序；`poiSearchService.curated` 不得包含 `needsReview`。
3. 核对并补齐北京核心地标：故宫博物院、天安门广场、天坛公园、颐和园、八达岭长城、慕田峪长城、国家博物馆、景山公园、北海公园、恭王府、什刹海、圆明园、雍和宫、前门/大栅栏、奥林匹克公园等。新增记录必须经高德 POI/地理编码核验真实坐标，并保留官方或地图来源；不得凭记忆编造开放时间与票价。
4. 默认首屏展示约 12–20 个核心精选；显式关键词搜索时再混合精选、高德/OSM 候选，且精选精确匹配优先。
5. 将“北京”视为浏览城市精选，不允许通过地址字段把全量 OSM 记录全部命中。
6. 默认 Marker 上限 30；搜索结果上限 50。只给真实坐标创建 Marker，精选优先；需要更多结果时使用分页/“查看更多”，不一次挂 261 个点。
7. 北京范围内的外国地标仿建、校内雕塑、村级遗址等开放候选不进入默认精选；只有用户明确搜索时才可作为待核验候选展示。
8. 保留当前右侧独立滚动条与左侧 sticky 地图；选中列表项后地图定位，地图点击反向高亮列表。

### 验证

- P0 的第 10 项通过。
- 默认页面结果数与 Marker 数可读；首屏直接看到故宫、天安门、天坛、颐和园等；不出现“埃菲尔铁塔/泰姬陵”等噪声。

## P5：完整回归、真实服务分层验收与清理

### 自动测试

依次运行：

```bash
npm test
npm run test:agent-console
npm run test:e2e
npm run harness
npm run build
npm run verify:live
npm audit --audit-level=high
```

### 浏览器人工路径

1. 新建会话，输入“我想去南锣鼓巷”。
2. 逐步选择人数、日期、真实出发地、交通；整个澄清阶段不出现完整攻略生成进度。
3. 修改预算和偏好，确认卡内容实时更新，会话标题仍为南锣鼓巷。
4. 点击最终确认，看到真实攻略生成进度。
5. 生成中切到探索；探索默认显示核心北京地标和受控 Marker。
6. 返回首页，恢复同一会话、同一 `runId` 和进度；完成后攻略自动出现一次。
7. 输入“继续”，不生成“继续 周末出行方案”，而是显示/继续当前南锣鼓巷规划。
8. 刷新页面，已完成攻略和 PlanningState 恢复；若刷新发生在进行中，诚实显示 `interrupted` 与重试入口。
9. 390、768、1280、1440 四档检查无横向溢出，进度卡和探索列表可键盘操作。

### 清理边界

- 只删除本轮修改产生的废弃函数、重复测试和临时截图/测试产物。
- 不清理主工作区已有用户/Gemini 改动，不删除其他 worktree，不执行 `git reset --hard`。
- `ExploreMapWorkbench` 若确认已无引用，可在 `rg` 和构建验证后删除；否则保留并报告。

### 外部阻塞的诚实报告

- 远端 `travel-agent` 仍为旧协议时，本地可以完成 V2 UI/状态机，但真实多 Agent 服务需部署后才能作为 live provider 验收。
- 整页关闭/跨设备仍继续生成需要服务端持久任务执行器；若本轮没有该基础设施，只交付 SPA 路由后台继续与诚实 interrupted 状态，不得用假进度冒充。
- 新增地标云端字段、数据和 RLS 需要数据库部署权限；本地迁移与 seed 可先验证，不假设密码或远端成功。

## 交付物

- V2 代码与测试；
- 更新后的 Agent runtime 架构决策文档；
- 探索精选地标清单及来源说明；
- 自动测试摘要；
- 浏览器截图与人工路径记录；
- 未解决的客观外部阻塞。
