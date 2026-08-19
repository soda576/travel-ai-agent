# 渐进式多 Agent 旅行规划实施计划（P0–P5）

- 日期：2026-08-13
- 设计依据：`docs/superpowers/specs/2026-08-13-progressive-multi-agent-travel-planning-design.md`
- 执行要求：从 P0 连续实现到 P5；除非遇到真实外部权限/服务阻塞，不得在某一阶段只交付计划或静态 UI

## 0. 开始前约束

1. 先运行 `git status --short --branch`，保留当前用户/Gemini/Codex 的全部既有改动。
2. 禁止 `git reset --hard`、禁止覆盖无关文件、禁止批量清理脏工作区。
3. 在新 worktree 中必须以 `startingState: working-tree` 继承当前未提交实现；不要从旧 HEAD 重建。
4. 每个阶段先写最小可失败测试，再改实现。
5. 外部 API 只经 service/Edge Function；不把私钥放到前端。
6. 多 Agent 是受类型约束的逻辑模块，不实现自由对话式 Agent 群。
7. 不以 mock 浏览器 E2E 代替 live provider 或真实部署证据。

## P0：阻止过早生成攻略，建立 Turn 契约和 Planning State

### P0.1 写失败测试

修改/新增：

- `src/types/agent.ts`
- `src/services/agentRuntimeService.test.ts`
- `src/components/agent/TravelChat.test.ts`
- `supabase/functions/travel-agent/progressive-turn.test.ts`
- `tests/e2e/agent-console.spec.ts`

测试：

1. “我想去南锣鼓巷”返回 `kind: clarification` 和 `field: partySize`。
2. clarification 不包含 `planSession`，页面不出现攻略标题和“保存到行程单”。
3. 已提供日期/人数的文本只询问第一个剩余字段。
4. 完整字段返回 `kind: confirmation`，仍不调用 guide。
5. 只有 `confirm` 动作允许返回 `kind: guide`。
6. 旧 `agent-turn.v1` guide 响应仍能被客户端兼容解析。

### P0.2 实现版本化联合类型

新增：

- `src/types/planningState.ts`

修改：

- `src/types/agent.ts`
- `src/types/conversation.ts`
- `src/services/agentRuntimeService.ts`
- `src/services/deterministicAgentRuntime.ts`

实现：

- `PlanningState`
- `PlanningField`
- `AgentQuestion`
- `AgentTurnAction`
- `AgentTurnResult`
- v1 guide 到 v2 guide 的兼容归一化

### P0.3 服务端 Orchestrator 骨架

新增：

- `supabase/functions/travel-agent/orchestrator.ts`
- `supabase/functions/travel-agent/requirement-agent.ts`
- `supabase/functions/travel-agent/clarification-agent.ts`
- `supabase/functions/travel-agent/contracts.ts`

修改：

- `supabase/functions/travel-agent/index.ts`
- `supabase/functions/llm-proxy/planning-intent-proxy.ts`

实现：

- 规则优先的增量字段合并
- DeepSeek intent Schema 扩展
- 缺字段时立即返回 clarification
- 字段完整时返回 confirmation
- 未确认前禁止调用攻略搜索与 guide writer

### P0.4 前端渲染分流

新增：

- `src/components/agent/AgentTurnMessage.tsx`
- `src/components/agent/AgentQuestionCard.tsx`

修改：

- `src/components/agent/TravelChat.tsx`
- `src/services/conversationService.ts`

实现 text/question/confirmation/guide 分流，保留取消与执行轨迹。

### P0 验证

```bash
npm test -- --run src/services/agentRuntimeService.test.ts src/components/agent/TravelChat.test.ts
npm run build
npm run test:agent-console -- --grep "clarification|confirmation"
```

## P1：结构化逐步问询组件与会话恢复

### P1.1 人数与单选问题

新增：

- `src/components/agent/QuickOptionQuestion.tsx`
- `src/components/agent/QuickOptionQuestion.test.tsx`

实现选项、键盘操作、禁用态、提交中状态和结构化 selection message。

### P1.2 日期范围日历

新增：

- `src/components/agent/DateRangeQuestion.tsx`
- `src/components/agent/DateRangeQuestion.test.tsx`
- `src/services/dateRangeService.ts`
- `src/services/dateRangeService.test.ts`

要求：

- 真实月份日期
- 月份切换
- 过去日期禁用
- 开始/结束范围高亮
- 单日选择
- 确认按钮
- 时区固定按 Asia/Shanghai 的本地日期语义

### P1.3 出发地候选

新增：

- `src/components/agent/LocationQuestion.tsx`
- `src/components/agent/LocationQuestion.test.tsx`
- `src/services/locationCandidateService.ts`

复用 `places-search`/`amap-proxy`，选择后保存真实 `GeoPoint(source=amap)`。自由文本未选中候选时仍为未确认。

### P1.4 交通、预算、偏好与确认卡

新增：

- `src/components/agent/PreferenceQuestion.tsx`
- `src/components/agent/PlanningConfirmationCard.tsx`
- 对应组件测试

支持修改任意字段并回到相应步骤。

### P1.5 持久化

新增迁移：

- `supabase/migrations/202608130001_progressive_planning_state.sql`
- `supabase/migrations/202608130001_progressive_planning_state.test.ts`

修改：

- `src/services/conversationService.ts`
- `src/services/cloudSyncService.ts`
- `src/types/conversation.ts`

添加 `planning_state`、`current_step`、`structured_payload`，保证游客 localStorage 与登录用户 Supabase 都能恢复。

### P1 验证

```bash
npm test -- --run src/components/agent src/services/dateRangeService.test.ts
npm run test:agent-console -- --grep "party|date range|origin|resume"
npm run build
```

人工路径：输入“我想去南锣鼓巷”，依次完成人数、日期、出发地、交通、偏好，刷新并确认状态未丢失。

## P2：Research Agent 与 Evidence Pack

### P2.1 搜索聚合测试

修改/新增：

- `supabase/functions/inspiration-search/search.test.ts`
- `supabase/functions/inspiration-search/sanitize.test.ts`
- `supabase/functions/travel-agent/research-agent.test.ts`

覆盖：

- Serper 足量时单独使用
- Serper 稀疏时 SerpAPI/Tavily 补充
- 去重与 URL 安全
- 百科、词典、教育、语言学习结果过滤
- 摘要长度与全文搬运限制
- provider outcome 和 fallback reason

### P2.2 Research Agent

新增：

- `supabase/functions/travel-agent/research-agent.ts`
- `supabase/functions/travel-agent/evidence.ts`

修改：

- `supabase/functions/travel-agent/orchestrator.ts`
- `supabase/functions/inspiration-search/index.ts`
- `src/types/agent.ts`

实现有限查询模板、`EvidenceItem[]`、检索时间、来源 URL、provider 状态。

### P2.3 前端证据展示

新增：

- `src/components/agent/ResearchProgress.tsx`
- `src/components/agent/GuideEvidenceList.tsx`

修改：

- `src/components/agent/AgentRunTrace.tsx`
- `src/components/agent/GuideMessageCard.tsx`

来源链接新窗口打开并使用安全 `rel`；不显示或保存未授权全文。

### P2 验证

```bash
npm test -- --run supabase/functions/inspiration-search supabase/functions/travel-agent/research-agent.test.ts
npm run verify:live
npm run test:agent-console -- --grep "research|source URL"
```

## P3：真实日期天气、地点核验与路线

### P3.1 天气契约测试

新增/修改：

- `src/types/weather.ts`
- `src/services/weatherService.test.ts`
- `supabase/functions/travel-agent/weather-route-agent.test.ts`
- `supabase/functions/amap-proxy/*` 相关测试

覆盖：

- 预报范围内逐日天气
- 超出预报范围返回 unavailable
- 不用当前天气冒充未来天气
- 多日行程覆盖每一天

### P3.2 Weather and Route Agent

新增：

- `supabase/functions/travel-agent/weather-route-agent.ts`
- `supabase/functions/travel-agent/place-verification-agent.ts`

修改：

- `supabase/functions/amap-proxy/index.ts`
- `supabase/functions/places-search/index.ts`
- `src/services/weatherService.ts`
- `src/services/mapService.ts`
- `src/services/guideMapModel.ts`

实现：

- `extensions=all` 或供应商等价的真实预报
- 日期覆盖状态
- 出发地/目的地高德坐标核验
- 用户选定交通方式的真实路线
- `live/estimated/unavailable` 真实地图状态
- 天气风险备选策略

### P3 验证

```bash
npm test -- --run src/services/weatherService.test.ts src/services/guideMapModel.test.ts supabase/functions/travel-agent/weather-route-agent.test.ts
npm run verify:live
npm run test:agent-console -- --grep "forecast|live route"
```

人工黄金路径：北京站到南锣鼓巷，日期在预报范围内，显示对应日期天气、真实路线和 `mapState=live`。

## P4：Writer、Verifier 与详细攻略

### P4.1 固定攻略 Schema

新增：

- `src/types/detailedGuide.ts`
- `supabase/functions/travel-agent/guide-schema.ts`
- `supabase/functions/travel-agent/guide-schema.test.ts`

字段必须覆盖设计文档第 5.7 节的 12 个部分。

### P4.2 Writer Agent

新增：

- `supabase/functions/travel-agent/guide-writer-agent.ts`
- `supabase/functions/travel-agent/guide-writer-agent.test.ts`

修改：

- `supabase/functions/llm-proxy/index.ts`
- `supabase/functions/travel-agent/orchestrator.ts`

Writer 只接收白名单地点、路线、天气和 Evidence Pack；不得自行引入新地点或无证据事实。

### P4.3 Verifier Agent

新增：

- `supabase/functions/travel-agent/guide-verifier-agent.ts`
- `supabase/functions/travel-agent/guide-verifier-agent.test.ts`

实现确定性检查优先、LLM 语义检查补充、最多一次重写。保存 verification 结果和失败原因。

### P4.4 详细攻略 UI

新增：

- `src/components/agent/DetailedGuideCard.tsx`
- `src/components/agent/DetailedGuideCard.test.tsx`

修改：

- `src/components/agent/GuideMessageCard.tsx`
- `src/index.css`

要求：章节折叠、逐日天气、预约、时间轴、路线、预算、备选、来源均可读；旧 guide 继续兼容。

### P4 验证

```bash
npm test -- --run supabase/functions/travel-agent src/components/agent/DetailedGuideCard.test.tsx
npm run build
npm run test:agent-console -- --grep "detailed guide|verifier"
```

## P5：云端闭环、部署、E2E 和上线证据

### P5.1 Guide run 持久化

新增迁移：

- `supabase/migrations/202608130002_guide_evidence_verification.sql`
- 对应迁移测试

扩展 `guide_runs`：`planning_state`、`evidence`、`verification`。验证 RLS 只允许用户读取自己的运行记录；游客记录不得暴露个人出发地。

### P5.2 完整 E2E

扩展 `tests/e2e/agent-console.spec.ts` 或按主题拆分：

1. 目的地输入后逐步澄清。
2. 点击选项无需输入文字。
3. 日期范围选择与确认。
4. 出发地候选确认。
5. 完整输入跳过已知步骤。
6. 最终确认前不生成攻略。
7. 刷新恢复。
8. 搜索来源 URL 可见。
9. 日期天气状态真实。
10. 高德 live route。
11. DeepSeek/搜索/高德失败的诚实降级。
12. 保存行程并完成后生成足迹。
13. 侧栏、移动端、夜间主题、横向溢出。

测试分层：

- Playwright fixtures 验证稳定 UI 契约。
- `verify:live` 验证真实供应商。
- 单独 live browser smoke 验证浏览器到远程 Edge Function 的端到端链路。

### P5.3 部署

在当前 Supabase link 和凭据可用时：

```bash
npx supabase migration list --linked
npx supabase db push
npx supabase functions deploy travel-agent
npx supabase functions deploy llm-proxy
npx supabase functions deploy inspiration-search
npx supabase functions deploy amap-proxy
npx supabase functions deploy places-search
```

禁止生成数据库密码；若凭据、网络或权限阻塞，保留本地实现并准确报告未部署项。

### P5.4 最终验证

至少执行：

```bash
npm run harness
npm run build
npm run verify:live
npm test
npm run test:agent-console
npm run test:e2e
npm audit --audit-level=high
git diff --check
```

浏览器人工验收视口：390×844、768×1024、1280×720、1440×900；日间和夜间至少各覆盖核心对话与详细攻略。

## 交付内容

完成时必须报告：

1. P0–P5 每阶段实际改动文件。
2. 自动测试命令、测试数量与结果摘要。
3. 真实服务 provider、状态和失败边界。
4. 数据库迁移、RLS、Edge Function 部署状态。
5. 浏览器人工路径和截图路径。
6. 仍存在的客观外部阻塞。
7. 不得用 mock、规则结果或本地迁移文件冒充真实生产部署成功。
