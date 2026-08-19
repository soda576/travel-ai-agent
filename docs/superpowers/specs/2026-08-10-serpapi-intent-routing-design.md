# SerpAPI 搜索与首页意图路由设计

## 目标

让用户在首页输入自然语言时能够得到可执行的北京出行规划，而不是把整句原样当成地点名搜索。例如，`我想去南锣鼓巷` 应识别出目的地为“南锣鼓巷”；`两个人周末去南锣鼓巷，人均 200，想拍照` 应同时识别同行人、预算和偏好。

公开攻略灵感检索新增 SerpAPI。现有 Tavily 保留为兜底，所有密钥继续仅存于 Supabase Edge Function Secrets。

## 范围与非目标

本次只覆盖北京、首页输入到工作台的意图路由，以及攻略灵感搜索。不会爬取、保存或展示小红书等第三方平台的全文和未授权图片；不会把网页搜索结果直接作为可生成行程的 POI。

## 方案

### 1. 快速地点解析优先

前端提交首页输入后，先调用现有精选地点库与 POI 搜索：

- 完全命中或高置信包含命中时，直接使用地点名；不调用 LLM。
- 未命中、或输入包含预算、人数、日期、天气、偏好等复合条件时，才调用服务端意图解析。
- POI 搜索仍以精选地点、高德候选和 OSM 候选分层返回；未复核候选不得伪装成精选地点或绕过原有核验。

这样“南锣鼓巷”类输入低延迟、低成本，复杂自然语言也有语义理解。

### 2. 服务端结构化意图解析

`llm-proxy` 新增 `planning-intent` action。浏览器只提交原始文本和当前城市；私密 LLM Key 不进入浏览器。

响应只允许以下字段：

```json
{
  "destinationQuery": "南锣鼓巷",
  "cityId": "beijing",
  "companion": "朋友",
  "budgetLevel": "100-300",
  "preferences": ["拍照"],
  "missingFields": ["date"],
  "confidence": 0.92
}
```

服务端校验枚举、字符串长度、数组长度和置信度范围；解析失败、LLM 未配置、超时或 JSON 非法时，返回可解释的规则解析结果。地点名必须在后续经 POI 服务再次核验，LLM 不可直接指定地点 ID 或生成路线、价格、营业时间。

首页把结构化意图写入一次性计划草稿并导航到工作台。工作台预填目的地、同行人、预算、偏好；`missingFields` 只以简短提示追问，不阻断先查看候选或继续生成规则攻略。

### 3. SerpAPI 主用、Tavily 兜底

`inspiration-search` 扩展为两个服务端 provider：

- 首选 SerpAPI：使用 `SERPAPI_API_KEY`，搜索公开网页，取标题、链接、域名、短摘要。
- Tavily 兜底：SerpAPI 配置缺失、超时、HTTP 失败或合格结果少于 3 条时调用 Tavily。
- 统一清洗、去重 URL/标题、限制摘要长度；响应里的 `source` 标明 `serpapi`、`tavily` 或 `fallback`。

不在 Vite 环境变量、前端源码、localStorage、日志或构建产物中出现 `SERPAPI_API_KEY`、`TAVILY_API_KEY` 或 LLM Key。Supabase Secrets 需要新增 `SERPAPI_API_KEY`；已有 `TAVILY_API_KEY` 保持不变。

## 用户流程

1. 用户输入“我想去南锣鼓巷”。
2. 本地/POI 高置信识别到“南锣鼓巷”，直接进入工作台并预填目的地。
3. 用户输入“周末两个人去南锣鼓巷，人均 200，想拍照”。
4. 本地解析不完整时，服务端 LLM 返回受校验意图；工作台预填条件，并提示补充日期。
5. 工作台用核验后的地点生成路线、天气和攻略；灵感卡先取 SerpAPI，失败或不足时取 Tavily。
6. 任一外部服务不可用时，保留规则解析、地点库搜索和规则攻略，并显示来源/降级状态。

## 验收与测试

- 单元测试：意图 schema 校验、规则降级、SerpAPI 请求/错误分类、SerpAPI 与 Tavily 结果去重。
- 前端测试：`我想去南锣鼓巷` 传递规范化目的地；复杂输入可预填同行人、预算和偏好。
- Edge Function 测试：无 SerpAPI Key 时 Tavily 仍可工作；两个 provider 都失败时返回 `fallback`。
- 真实链路：配置 Supabase Secret 后，首页输入“我想去南锣鼓巷”能进入预填工作台；搜索结果明确标识 SerpAPI 或 Tavily，且不显示第三方全文。
- 完整验收：`npm test`、`npm run harness`、`npm run build`、`npm audit --audit-level=high`。
