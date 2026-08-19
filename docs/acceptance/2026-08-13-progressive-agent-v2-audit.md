# 渐进式旅行 Agent V2 当前产物审计

日期：2026-08-13
审计对象：`http://127.0.0.1:4173/app` 与 `/app/explore`
代码基线：`/Users/soda/.codex/worktrees/bd48/travel`

## 结论

当前版本已经具备人数、日期范围、真实出发地候选、交通方式和确认卡的基本形态，但还不能把“条件澄清”“最终攻略生成”“跨页面运行恢复”视为三个独立状态。因此用户每确认一个字段都会看到完整 5 阶段执行轨迹；离开首页后，运行仍可能在旧组件里继续，但新页面实例无法订阅它；返回后只能看到后来写入的消息，看不到同一任务的实时状态。

这不是必须更换 Agent 框架的问题。根因是前端运行所有权、状态机边界和会话恢复契约不完整。应先用现有 typed state machine 修复；此时引入 LangGraph、AutoGen 等框架只会增加部署和调试面，不能自动修复 React 路由卸载、活动会话选择或本地持久化。

## 审计步骤与健康度

1. **恢复已有澄清会话：部分可用**
   - 已保存的目的地、人数和日期可以从 `conversation.planningState` 恢复。
   - 出发地输入框仍把上一轮验收例子“首都师范大学”写进产品占位文案，不应成为默认产品内容。
   - 历史列表存在多个同名会话，活动会话只依赖排序与组件状态，没有稳定 URL/持久化选择。

2. **选择真实出发地：不合格**
   - 选择高德候选后，页面立即展示“连接 Travel Agent / 制订计划 / 检索真实地点与路线 / 核验来源与坐标 / 生成攻略”五阶段轨迹。
   - 此时交通、预算、偏好和最终确认尚未完成，执行链过早且语义错误。
   - 五个阶段由客户端一次性伪造为 `running`，不是服务端真实进度；这会让用户误以为已经开始联网检索和写攻略。

3. **运行时切到探索：不合格**
   - `TravelChat` 卸载后，`isRunning`、`currentEvents` 和 `AbortController` 一并失去 UI 所有者。
   - 请求未被统一协调器接管；返回首页的新组件实例不知道旧请求是否仍在运行，也无法停止、去重或恢复进度。
   - 旧请求完成后可能写入消息，但新实例不会稳定收到通知，存在“结果已写入但当前页面不刷新”和重复提交风险。

4. **探索默认结果：不合格**
   - 默认以“北京”作为全文查询，城市名会匹配大量地址，当前页面一次显示 261 个结果和 Marker。
   - `poiSearchService` 的 `curated` 分组直接使用 `placeService.searchPlaces`，后者并未过滤 `curationStatus`；变量名称与真实数据资格不一致。
   - 默认地图混入“埃菲尔铁塔、泰姬陵、曼谷大皇宫”等北京范围内的仿建或噪声 POI，不适合作为城市精选首屏。
   - 故宫虽存在，但在列表约第 18 位；天安门广场未进入本地精选数据。地图密集 Marker 严重遮挡。

5. **返回首页：部分可用**
   - 出发地结果最终写入会话，页面推进到交通方式，说明基础 `planningState` 有持久化。
   - 但原执行轨迹已经消失，无法判断任务是否完成、失败或仍在后台运行。
   - “继续”会被 `parseDestination` 当成新目的地，可能生成“继续 周末出行方案”，这是会话语义丢失，不是模型能力不足。

## 代码层根因

- `src/components/agent/TravelChat.tsx`
  - 每次 `handleTurn` 都调用 `/travel-agent`，没有区分澄清动作和最终 `confirm`。
  - `isRunning`、`currentEvents`、`AbortController` 都是组件局部状态。
  - `createPendingAgentEvents` 在请求开始时伪造五个同时运行阶段。
  - 用户消息 `<p>` 被重复渲染两次。
- `src/services/deterministicAgentRuntime.ts`
  - 即使是结构化澄清动作，也发出“理解需求/等待补充条件”等 Agent 事件。
- `src/services/progressivePlanningService.ts` 与 `supabase/functions/travel-agent/requirement-agent.ts`
  - “继续/接着/返回”没有 continuation 语义，会被解析为新目的地。
- `src/pages/ConsoleHomePage.tsx`
  - 活动会话没有写入 URL 或稳定存储；路由返回时按 `activeConv` 或排序第一项重新选择。
- `src/pages/ExplorePage.tsx`
  - 默认城市名走广义 POI 搜索，没有独立的“精选首屏”查询。
- `src/services/placeService.ts` 与 `src/services/poiSearchService.ts`
  - 精选与开放候选的服务契约混用；缺少地标优先级和默认结果上限。
- `src/components/explore/ExploreMapPanel.tsx`
  - 对全部有坐标结果创建 Marker，没有默认上限、聚合或视口约束。

## 现有测试的覆盖缺口

当前相关 9 个 Vitest 测试全部通过，但其中 `TravelChat.test.ts` 正在断言“任何回合都创建 5 阶段等待轨迹”，等于把本次缺陷固化成正确行为。E2E 也断言首次澄清时执行链可见，却没有覆盖：

- 确认前不显示完整攻略生成进度；
- 结构化选项不调用 `/travel-agent`；
- 最终确认后切到探索、再回来仍能看到同一个运行；
- 旧运行完成后当前页面自动出现结果且只写入一次；
- “继续”保留当前目的地；
- 默认探索只显示精选地标并限制 Marker 数量。

## 可访问性风险

- 每次字段选择都创建五条动态 `status` 内容，屏幕阅读器可能反复播报无意义进度。
- 261 个 Marker 与长列表造成认知负担；地图上的密集点位几乎不可辨认。
- 本轮截图不能证明键盘焦点在跨路由返回后恢复，也不能证明动态状态具备正确 `aria-live` 策略，需要在 V2 E2E 中补测。

## 本轮证据限制

- 已在真实 4173 预览中复现澄清、出发地选择、跨路由和探索默认结果。
- 未在登录账号下验证 Supabase 跨设备会话恢复。
- 未执行“最终确认后浏览器整页刷新仍继续远端任务”；V2 先保证 SPA 路由切换后台继续，整页刷新若要真正续跑需要服务端持久任务能力，不能用本地假进度冒充。

## 最终修复记录（2026-08-13）

以下问题已按 typed state machine 与运行所有权边界完成修复，未引入 LangGraph 或自由互聊式多 Agent：

- 澄清阶段只使用本地 `PlanningState` 推进；结构化选项和探索“以此规划”在最终确认前不会请求 `/travel-agent`，也不会显示攻略生成链。
- 探索“以此规划”原子创建新会话，写入 `我想去{地点}` 与首张人数卡；旧会话、旧消息与后台 run 保留，刷新通过 URL 中的 conversation id 恢复同一会话。
- 地图只接受有限、非 mock/estimated 的真实坐标；结果与 Marker 双向选中，选中点使用带地点名的醒目蓝色 Pin，最多渲染 30 个点。
- 设置页将游客认证状态与 Supabase 运行探测分离；公开 endpoint 采用受控超时的 auth/REST/Functions 探测，不再用环境变量存在与否冒充“在线”。
- 足迹日历标题改为受限的单列标题/控制区布局，保持月份、前后月份切换和真实日期筛选。
- 严格 `verify:live` 现要求 V2 turn、guide、详细攻略、验证成功、source audit，以及 live 地图或带原因的 unavailable；任何 estimated 地图均不得通过。

最终本地证据：129 个 Vitest 断言、12 个 Agent Console E2E、18 个全量 E2E 通过；四档截图位于 `docs/acceptance/screenshots/final-explore-handoff-2026-08-13/`。严格线上结果与部署阻塞见 `2026-08-13-final-live-deployment.md`。
