# 渐进式多 Agent 旅行规划设计

- 日期：2026-08-13
- 状态：Approved for implementation
- 适用范围：首页输入进入 `/app` 后的 Travel Agent 对话、`/travel-agent` Edge Function、搜索/地图/天气/攻略生成与会话持久化
- 核心目标：信息不完整时先澄清，不提前生成攻略；信息确认后再执行联网检索、事实核验和固定格式攻略生成

## 1. 背景与问题

当前流程在用户只输入“我想去南锣鼓巷”时，会立即调用完整 Agent 并输出一份简略攻略。虽然 intent 结果已经包含 `missingFields`，服务端仍继续检索地点并生成 guide，导致：

1. 人数、日期、出发地、交通方式等关键条件没有补齐。
2. 单轮响应替代了真正的渐进式多轮规划。
3. `inspiration-search` 已支持 Serper、SerpAPI、Tavily，但没有进入 `/travel-agent` 攻略链路。
4. 当前天气能力不能把“当前天气”改写成任意未来日期的真实预报。
5. 攻略输出字段过少，缺少预约、分日安排、逐段交通、预算拆分、天气备选和来源证据。

## 2. 设计原则

1. **先补齐、再生成**：最终确认之前不得返回 `guide`。
2. **少输入、多选择**：人数、交通、预算、偏好使用可点击选项；日期使用范围日历；地点使用高德候选。
3. **自动跳过已知字段**：用户一次说全时直接进入确认，不重复询问。
4. **一个问题一个决策**：每轮只推进一个关键字段，避免一次展示长表单。
5. **结构化状态优先**：每轮把自然语言和点击结果合并进 `PlanningState`，不依赖历史文本猜测全部状态。
6. **证据先于写作**：Writer 只能使用 Research、Place、Weather/Route Agent 输出的证据包。
7. **真实来源与诚实降级**：搜索、天气、路线、模型和规则来源均可见；失败不伪装成功。
8. **兼容现有代码**：复用 `AgentRuntimeService`、`conversationService`、`inspiration-search`、`places-search`、`amap-proxy`、`llm-proxy`、`PlanSession` 和现有控制台组件。
9. **逻辑多 Agent，单服务部署**：第一版在一个 `/travel-agent` Orchestrator 内运行多个有类型约束的逻辑 Agent，不拆成多个自由通信微服务。

## 3. 用户体验

### 3.1 最小必填字段

生成攻略前必须确认：

- `destination`：目的地或规划方向
- `partySize`：同行人数
- `startDate`、`endDate`：出行日期范围，单日时二者相同
- `origin`：真实可定位出发地
- `transportMode`：公共交通、驾车、打车、步行优先

建议确认但允许选择“不限”的字段：

- `budgetLevel`
- `preferences`
- `pace`

### 3.2 示例流程

用户：`我想去南锣鼓巷`

Agent 第一步：

> 已识别目的地：北京·南锣鼓巷。这次几个人出行？

选项：`1 人`、`2–3 人`、`4–5 人`、`6 人以上`

第二步展示日期范围日历：

- 第一次点击设置开始日期。
- 第二次点击设置结束日期。
- 支持“仅当天”。
- 过去日期不可选。
- 选择后显示日期范围和天数。
- 点击“确认日期”后才写入状态。

第三步询问出发地：

- 常用出发地（若存在）
- 北京站、北京南站等快捷项
- 输入小区、地铁站、商圈或车站
- 必须从高德候选中确认后才视为可用于路线的真实地点

第四步选择交通方式。

第五步用一张紧凑卡确认预算、节奏和偏好。

第六步展示确认卡：

- 目的地
- 人数
- 日期范围
- 出发地
- 交通方式
- 预算
- 偏好
- `修改` 与 `确认并生成攻略`

只有用户点击确认后，状态才进入 `researching`。

### 3.3 自然语言与点击共存

用户可以在任意步骤输入自然语言修正：

- “改成周日”
- “其实三个人”
- “从国贸出发”
- “预算提高到 500”

Requirement Agent 将增量字段合并进已有状态，只修改用户明确表达的内容。已确认字段不得被模型无依据覆盖。

## 4. Orchestrator 状态机

```text
understanding
  -> collecting_requirements
  -> awaiting_confirmation
  -> researching
  -> verifying
  -> composing
  -> ready

任意阶段：
  -> cancelled
  -> fallback（部分服务失败但仍可继续）
  -> error（无法安全继续）
```

状态转换规则：

1. `understanding`：解析本轮输入，合并 Planning State。
2. `collecting_requirements`：发现缺失字段时只返回下一张问题卡。
3. `awaiting_confirmation`：字段完整后返回确认卡，不调用 Research/Writer。
4. `researching`：用户确认后并发调用攻略检索、地点核验、天气路线。
5. `verifying`：聚合证据并执行事实边界检查。
6. `composing`：Writer 按固定 Schema 生成攻略。
7. `ready`：Verifier 通过后返回最终攻略；最多允许一次受控重写。

## 5. 多 Agent 角色

### 5.1 Orchestrator

职责：

- 读取/保存会话状态
- 决定下一步问题
- 控制并发、超时、取消和重试
- 聚合所有 Agent 结果
- 不直接编写攻略正文

### 5.2 Requirement Agent

输入：用户本轮文本、结构化选择、已有 `PlanningState`。

输出：

```ts
type PlanningState = {
  destination?: string;
  destinationCandidateId?: string;
  partySize?: "solo" | "twoToThree" | "fourToFive" | "sixPlus";
  startDate?: string;
  endDate?: string;
  origin?: string;
  originPoint?: GeoPoint;
  transportMode?: "transit" | "driving" | "taxi" | "walking";
  budgetLevel?: "under100" | "100to300" | "300to500" | "unlimited";
  preferences: string[];
  pace?: "relaxed" | "balanced" | "packed";
  missingFields: PlanningField[];
  confirmed: boolean;
  revision: number;
};
```

实现策略：简单字段规则优先；复杂表达调用 DeepSeek intent；输出必须通过 Schema 校验。

### 5.3 Clarification Agent

根据第一个缺失字段生成结构化问题，不生成自由格式长文。

问题类型：

- `single-select`
- `multi-select`
- `date-range`
- `location`
- `confirmation`

### 5.4 Research Agent

服务端调用现有 `inspiration-search`，按有限查询模板搜索：

- `{目的地} 游玩攻略 交通`
- `{目的地} 官方 开放时间 预约`
- `{目的地} 周边 景点 {天数}日游`
- `{目的地} {偏好} 攻略`

供应商顺序沿用：Serper 主检索，SerpAPI/Tavily 补充。不得让模型直接持有 API Key 或自由访问浏览器。

输出 `EvidenceItem[]`：

```ts
type EvidenceItem = {
  id: string;
  provider: "serper" | "serpapi" | "tavily" | "curated" | "amap" | "weather";
  sourceType: "official" | "map" | "guide" | "weather" | "curated";
  title: string;
  summary: string;
  sourceUrl?: string;
  publishedAt?: string;
  retrievedAt: string;
  claims: string[];
  relatedPlaceNames: string[];
};
```

继续过滤百科、词典、语言学习、教育聚合、低质量重复结果。不得保存未授权全文。

### 5.5 Place Verification Agent

- 精选地点优先。
- 高德 POI 用于真实地址与坐标。
- OSM 只用于候选召回，未复核候选不能直接写进最终攻略。
- 处理同名地点、父子 POI、北京边界和类别资格。
- 输出 `allowedPlaceNames` 和来源审计。

### 5.6 Weather and Route Agent

- 使用确认日期、出发地、目的地和交通方式。
- 在供应商预报范围内获取逐日天气。
- 超出范围返回 `forecast-unavailable`，不得用当前天气冒充未来预报。
- 只有高德真实起终点坐标和真实路径存在时，`mapState = live`。
- 准备雨天、高温、低温等可核验备选策略。

### 5.7 Guide Writer Agent

只读取 Planning State 与 Evidence Pack，按固定 Schema 输出：

1. 行程概览
2. 日期、人数和出发地
3. 每日天气与穿衣建议
4. 出发前预约清单
5. 分日分时段行程
6. 每段交通方式和预计耗时
7. 餐饮区域建议（无证据时只写区域，不编造商户）
8. 预算拆分
9. 天气/拥挤备选
10. 避坑提醒
11. 地图与路线状态
12. 来源链接及检索时间

### 5.8 Guide Verifier Agent

检查：

- 是否完全使用确认后的日期、人数、出发地和预算
- 所有地点是否在白名单
- 天气是否属于对应日期和真实来源
- 路线是否来自高德
- 是否出现无证据票价、营业时间、商户或活动
- 来源链接是否来自 Evidence Pack
- 预算加总是否合理
- 是否覆盖整个日期范围

失败时只允许 Writer 重写一次；再次失败则输出明确的规则降级结果和未核验项。

## 6. API 契约

现有 `AgentResult` 改为版本化联合类型，并在迁移期兼容旧 guide：

```ts
type AgentTurnResult =
  | {
      version: "agent-turn.v2";
      kind: "clarification";
      planningState: PlanningState;
      question: AgentQuestion;
    }
  | {
      version: "agent-turn.v2";
      kind: "confirmation";
      planningState: PlanningState;
    }
  | {
      version: "agent-turn.v2";
      kind: "guide";
      planningState: PlanningState;
      planSession: PlanSession;
      evidence: EvidenceItem[];
      sourceAudit: PlanSourceAudit[];
      provider: string;
      model: string;
      generationSource: "ai" | "rules";
      mapState: "live" | "estimated" | "unavailable";
    };
```

客户端请求增加：

```ts
type AgentTurnAction =
  | { type: "message"; text: string }
  | { type: "select"; field: PlanningField; value: string | string[] }
  | { type: "date-range"; startDate: string; endDate: string }
  | { type: "location"; candidateId: string; label: string; point: GeoPoint }
  | { type: "confirm" }
  | { type: "edit"; field: PlanningField };
```

NDJSON 继续输出可验证执行阶段，不输出隐藏思维链。

## 7. 前端组件

新增或拆分：

- `AgentQuestionCard`
- `QuickOptionQuestion`
- `DateRangeQuestion`
- `LocationQuestion`
- `PreferenceQuestion`
- `PlanningConfirmationCard`
- `ResearchProgress`
- `DetailedGuideCard`
- `GuideEvidenceList`

要求：

- 所有选项可键盘操作并有可访问名称。
- 日历支持月份切换、有效日期、范围高亮和窄屏重排。
- 选择动作保存为结构化消息，同时显示为用户操作记录。
- 刷新后恢复未完成问题。
- 提交期间可取消，不能重复提交。
- 夜间主题、390/768/1280/1440 视口无溢出。

## 8. 持久化与迁移

使用非破坏性迁移扩展现有表：

```sql
alter table public.conversations
  add column if not exists planning_state jsonb not null default '{}'::jsonb,
  add column if not exists current_step text not null default 'understanding';

alter table public.conversation_messages
  add column if not exists structured_payload jsonb;

alter table public.guide_runs
  add column if not exists evidence jsonb not null default '[]'::jsonb,
  add column if not exists verification jsonb,
  add column if not exists planning_state jsonb;
```

RLS 继续使用会话所属用户策略；游客状态保存在 localStorage。不得在前端或数据库正文中保存搜索/模型 API Key。

## 9. 降级行为

- DeepSeek intent 不可用：规则解析已知字段，继续提问。
- 搜索不可用：可使用精选地点与官方/地图数据生成较短攻略，明确 `webResearchStatus = unavailable`。
- 天气超出预报范围：显示“尚无可靠预报”，不生成模拟天气。
- 高德路线不可用：保留地点和攻略，地图状态为 `estimated` 或 `unavailable`。
- Writer 不可用：使用 Evidence Pack 生成固定模板规则攻略。
- 任一服务 404/超时：在执行轨迹和来源区明确显示，不伪装为 AI 成功。

## 10. 验收标准

1. 输入“我想去南锣鼓巷”后只出现人数选择，不出现攻略。
2. 完成人数、日期范围、出发地、交通、预算偏好后出现确认卡。
3. 点击最终确认前，Research/Writer 不执行。
4. 用户一次说全信息时跳过已知问题，直接确认。
5. 刷新后恢复当前问题和已选值。
6. 最终攻略包含天气、预约、详细时间轴、路线、预算、备选、避坑和来源链接。
7. 搜索证据来自 Serper/SerpAPI/Tavily，低质量结果被过滤。
8. 预报范围外不显示伪造天气。
9. 真实起终点和高德路线存在时 `mapState = live`。
10. DeepSeek、搜索或高德失败时仍诚实降级。
11. 登录用户状态与攻略证据可跨刷新读取；游客本地状态不丢失。
12. 单元、集成、E2E、Harness、构建、live verification 和依赖审计全部按证据层级报告。

## 11. 不做事项

- 不引入 LangGraph/AutoGen 作为第一版前提。
- 不让多个自由 Agent 无限互聊或循环反思。
- 不抓取或保存未授权攻略全文。
- 不把搜索摘要直接当作票价、营业时间或预约事实。
- 不用当前天气冒充未来天气。
- 不在信息未确认时提前生成“看似完整”的攻略。
- 不删除现有路线、探索、行程、足迹和合规功能。
