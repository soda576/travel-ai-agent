# 探索地图标记与独立规划会话设计

日期：2026-08-13  
状态：已由用户书面确认
适用范围：`/app/explore` 地图探索、探索结果列表、`/app` Travel Agent 会话入口、相关本地/云端持久化和验收脚本

## 1. 目标

修复探索到规划之间的两个断点：

1. 搜索地点后，所有具备真实坐标的结果在高德地图上显示标准地点 Marker；当前选中地点使用醒目的蓝色 Pin 和地点名称，地图与右侧结果列表双向联动。
2. 点击“以此规划”后创建全新的规划会话，保留旧会话不变；新会话自动写入“我想去{地点名}”并进入同行人数等缺失条件追问，不复用旧会话，也不提前生成攻略。

同时明确 Supabase 发布边界：凭据配置、数据库迁移和 Edge Function 部署是三个独立步骤。本功能默认不改数据库 schema，不重复执行已应用迁移。

## 2. 已确认的产品决策

### 2.1 Marker 展示

采用“全部真实坐标结果 + 当前选中地点高亮”的方案：

- 搜索结果和默认精选结果中，只有 `lat/lng` 均为有限数值且来源不是 `mock/estimated` 的地点可以创建 Marker。
- 地图显示当前结果集前 30 个真实坐标 Marker，不为缺坐标地点生成估算位置。
- 普通 Marker 使用高德地图标准 Pin，不再使用难以识别的小圆点冒充地点标志。
- 当前选中地点使用更高层级的蓝色 Pin，并显示地点名称标签。
- 点击右侧地点卡片：选中该地点、地图居中并缩放、打开或突出对应 Marker。
- 点击地图 Marker：选中对应地点，并将右侧结果列表滚动到对应卡片。
- 新搜索完成后，地图使用真实 Marker 自动调整可视范围；只有一个结果时直接居中并使用适合街区/景点的缩放级别。
- 地图 Key 缺失、域名白名单错误或脚本加载失败时，继续显示诚实的列表降级，不显示伪造 Marker。

### 2.2 “以此规划”会话行为

点击按钮后的原子流程如下：

1. 以当前地点和当前城市创建一个新的 `Conversation`，标题使用地点名称。
2. 向新会话写入首条用户消息：`我想去{地点名称}`。
3. 将地点名称、精选/POI 标识和真实坐标（如有）写入新的 `PlanningState`；坐标必须保留来源。
4. 调用现有本地渐进式澄清 reducer，生成第一张缺失条件问题卡，通常是“这次几个人出行？”。
5. 写入对应 assistant question message。
6. 导航到 `/app?conversation=<newConversationId>`。
7. 首页只恢复这个新会话，不再通过 `destination` 查询参数尝试给旧会话补发消息。

该流程必须保证：

- 旧会话及其消息、规划状态和后台生成任务完全保留。
- 每次明确点击“以此规划”创建一个新会话；页面刷新不会重复创建。
- 进入新会话后不需要用户再次输入目的地。
- 确认所有条件前 `/travel-agent` 调用次数为 0。
- 创建本地会话成功后即可进入规划；已登录用户的云端同步在后台执行，云端失败不得撤销本地会话。
- 若创建新会话失败，停留在探索页并显示错误，不跳到旧会话。

## 3. 方案比较

### 方案 A：只传 `destination` 查询参数

沿用 `/app?destination=...`，让首页自行判断是否创建会话。改动少，但刷新、历史恢复和异步云端合并容易造成重复会话；当前缺陷正来自这一边界不清晰。不采用。

### 方案 B：探索页先创建完整新会话，再按 ID 导航

通过专用 service 原子创建会话、首条消息、规划状态和第一张问题卡，再导航到明确的 conversation ID。行为可测试、刷新幂等、不会污染旧会话。采用。

### 方案 C：只用 `location.state` 临时传递地点

不污染 URL，但刷新后状态丢失，无法支撑可靠恢复和跨设备同步。不采用。

## 4. 架构与职责

### 4.1 `ExploreMapPanel`

只负责高德地图生命周期、Marker 创建/更新、真实坐标过滤、视野调整和地图侧选择事件，不负责创建规划会话。

需要维护 `placeId -> AMap.Marker` 映射，使选中状态改变时只更新 Marker 样式和标签，不销毁并重建整张地图。

### 4.2 `ExploreResultsPanel`

负责结果列表、选中卡片样式和滚动定位。每张卡片增加可识别的 `data-testid`/ARIA 状态；收到地图侧选择后，对应卡片调用 `scrollIntoView({ block: "nearest" })`。

### 4.3 `explorePlanningHandoffService`

新增页面外 service，职责限定为：

- 校验地点名称、城市和坐标来源；
- 创建新 conversation；
- 写入首条用户消息；
- 使用现有 `advanceClarification` 生成 planning state 和问题消息；
- 返回 `{ conversationId }` 或结构化错误。

页面不得复制 `TravelChat.handleTurn` 的业务逻辑，也不得直接调用 DeepSeek、搜索 API 或 Supabase 私密接口。

建议接口：

```ts
type ExplorePlanningHandoffInput = {
  place: Place;
  cityId: string;
};

type ExplorePlanningHandoffResult = {
  conversationId: string;
};

startExplorePlanning(input: ExplorePlanningHandoffInput): ExplorePlanningHandoffResult;
```

### 4.4 `ConsoleHomePage`

继续以 `conversation` 查询参数作为唯一会话选择依据。`destination` 只保留给官网首屏等尚未预创建会话的入口，并且必须创建新会话后才能自动发送，不能向已有消息的会话静默追加。

探索入口完成后应移除 URL 中的 `destination`，避免刷新触发第二次初始化。

## 5. 数据真实性与 Supabase 边界

### 5.1 Key 不是迁移

- `apikey.txt`/环境变量提供连接项目、调用 API 或 CLI 认证所需的凭据。
- migration SQL 描述数据库 schema 的版本变化。
- Edge Function 部署更新服务端运行代码，不等于数据库迁移。

本功能不新增数据库表、字段、索引、RLS 策略或数据库函数，因此不创建新 migration，也不执行无差别 `db push`。

### 5.2 发布前检查

远端现有目标表已经通过匿名 REST 可达性检查。发布前只执行：

1. 只读核对远端 migration history 与仓库 migration 文件。
2. 若 CLI 支持，运行 `db push --dry-run`；输出为空或仅包含已应用迁移时，不执行正式 push。
3. 只有发现明确未应用且经过人工审阅的 migration 时，才单独申请执行。
4. 本轮重点部署新版 `travel-agent` Edge Function，并重新运行严格 V2 live verification。

任何数据库密码和私密 Key 都不得写入源码、计划、命令输出或 Git。

## 6. 错误与并发处理

- 地图初始化失败：显示列表降级和真实错误提示，规划按钮仍可使用已核验地点。
- 地点缺少真实坐标：允许以地点名开始澄清，但明确路线将在后续 POI 核验后生成；地图不放 Marker。
- 用户连续点击“以此规划”：按钮在同步创建阶段禁用，单次点击只创建一个会话。
- 本地写入中途失败：回滚本次创建的 conversation/messages，保留旧会话。
- 云端同步失败：保留本地成功结果，显示“已保存到本机，稍后同步”，不得跳回旧会话。
- 旧会话存在后台 Agent run：新会话独立展示；旧任务继续由现有 `agentRunCoordinator` 管理。

## 7. 测试与验收

### 7.1 单元/组件测试

- 只为真实坐标地点生成 Marker；`mock/estimated` 和缺坐标地点被排除。
- 搜索结果更新时复用地图实例并更新 Marker 集合。
- 选择卡片会居中并高亮对应 Marker；点击 Marker 会选择并滚动到对应卡片。
- `startExplorePlanning` 创建新的 conversation ID，不修改旧 conversation。
- 新会话包含且只包含一条初始用户目的地消息和一条渐进式问题消息。
- 新 planning state 保存地点 ID、名称和真实坐标来源。
- 创建阶段失败不会留下半成品会话。

### 7.2 Playwright 核心路径

1. 预置一个带历史消息的旧会话。
2. 打开探索页，搜索“故宫”。
3. 断言具备真实坐标的结果都有 Marker，故宫为选中蓝色 Pin 并显示名称。
4. 点击其他 Marker，右侧对应卡片进入选中态并滚动可见。
5. 点击“以此规划”。
6. 断言 URL 包含新的 conversation ID，且与旧 ID 不同。
7. 断言新会话显示“我想去故宫博物院”和“这次几个人出行？”。
8. 断言旧会话消息未出现在新窗口，返回历史会话后内容仍完整。
9. 刷新页面，断言没有新增第二个会话，当前问题仍可继续。
10. 断言确认前 `/travel-agent` 调用次数为 0。

### 7.3 回归命令

```bash
npm run harness
npm test
npm run test:agent-console
npm run test:e2e
npm run build
TRAVEL_ENV_FILE=/Users/soda/Code/travel/.env.local npm run verify:live
npm audit --audit-level=high
git diff --check
```

`verify:live` 必须新增 V2 条件：`version`、`kind`、`detailedGuide`、`verification.ok`、真实 `mapState` 和 `sourceAudit`。旧协议即使 HTTP 200，也不得标记为完整上线通过。

## 8. 非目标

- 不增加数据库 schema 或重复迁移历史数据。
- 不删除或合并用户已有会话。
- 不在地图上显示估算坐标、mock 坐标或无来源地点。
- 不引入新的 Agent 框架。
- 不重写探索页、首页或会话系统的整体视觉结构。
- 不在本任务中实现 Marker 聚合、热力图或路线规划。

## 9. 完成标准

- 用户搜索地点后能在真实高德地图上看到清晰、可选、与列表同步的地点 Pin。
- “以此规划”始终进入一个新的、已预填目的地的渐进式规划会话。
- 旧会话和后台任务不受影响，刷新不会重复建会话。
- 无地图 Key 时列表规划仍可用且降级诚实。
- 本轮未发生无必要数据库迁移；远端 V2 Edge Function 部署与严格 live verification 单独验收。
