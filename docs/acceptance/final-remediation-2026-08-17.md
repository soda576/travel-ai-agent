# 去哪玩 · 最后一轮验收修复报告（2026-08-17）

工作区：`/Users/soda/Code/travel`（唯一 worktree，分支 `main`，HEAD `ab471b3`）
本轮按任务要求：每项先写失败测试再修改实现；保留既有未提交验收截图；未 push、未提交 git（由用户决定）；未执行 migration / db push。

---

## 1. 修改文件列表

### P0 最终来源契约
- `supabase/functions/travel-agent/orchestrator.ts`：最终组装重建（replyMarkdown / planSession / detailedGuide / sourceAudit 单一事实源；`mergeSourceAudit` 按 id 去重；AI 成功时剔除 rules 草稿的 route/weather 降级审计；`finalReplyMarkdown` 依据最终 writer 状态生成）
- `supabase/functions/travel-agent/progressive-turn.test.ts`：新增 2 个契约测试（AI 一致性与完整 rules 降级）
- `tests/e2e/agent-console.spec.ts`：新增综合 E2E（用例 9–13、16、17）

### P1 精确事实核验边界
- `supabase/functions/travel-agent/contracts.ts`：新增 `VerifiedFact` 类型
- `supabase/functions/travel-agent/verified-facts.ts`（新）：`extractPreciseClaims` / `buildVerifiedFacts`（官方/curated 准入 + 冲突整类剔除）/ `supportsClaim`
- `supabase/functions/travel-agent/verified-facts.test.ts`（新）：精确事实边界测试
- `supabase/functions/travel-agent/guide-verifier-agent.ts`：扫描 overview / reservationChecklist / segments / pitfalls / diningAreaAdvice / budgetBreakdown 的精确事实，无 verifiedFact 支持则 verification.ok=false
- `supabase/functions/travel-agent/guide-writer-agent.ts`：确定性 Writer 只写 verifiedFacts 支持的精确事实，否则安全文案；pitfalls 去掉无证据预约断言
- `supabase/functions/travel-agent/guide-schema.ts`：`GuideWriterInput.verifiedFacts`
- `supabase/functions/travel-agent/place-verification-agent.ts`：curated 地点提取 openingHoursText / reservationRequired / estimatedCostText
- `supabase/functions/llm-proxy/detailed-guide-contract.ts`：prompt 明确"只能复制 verifiedFacts 中的精确事实"

### P2 用户显示与响应式
- `src/services/planningLabelService.ts`（新）+ `planningLabelService.test.ts`（新）：统一枚举标签映射
- `src/components/agent/DetailedGuideCard.tsx` + `.test.tsx`：confirmedInputs 显示标签，DOM 无 raw enum
- `src/components/agent/PlanningConfirmationCard.tsx`：复用共享映射
- `src/styles/workspace.css`：侧栏断点 768→1024（`lg` 起显示），底部导航同步；`qn-nav-item-active` 用 surface-strong + line-strong 边框
- `src/styles/components.css`：`.ui-segmented button { white-space: nowrap }`
- `src/pages/ExplorePage.tsx`：header 上下排列改到 `lg`；加 `explore-header` 类
- `src/pages/SettingsPage.tsx`：双栏布局延迟到 `lg`
- `src/components/layout/AppShell.tsx`、`src/pages/ConsoleHomePage.tsx`：drawer/历史按钮断点 768→1024

### P3 高德健康状态与深色主题
- `src/services/amapBrowserService.ts`：模块级 `AmapBrowserHealth`（not_configured/checking/reachable/degraded/unreachable），加载成功/失败/超时真实更新
- `src/services/serviceHealthService.ts`：amap-js 状态来自浏览器加载结果，Key 只代表 configured
- `src/index.css`：删除 `.settings-page .ui-panel` 半透明白覆盖（深色对比度不足根因）
- `tests/e2e/theme.spec.ts`：新增深色导航对比度测试；`tests/e2e/agent-console.spec.ts`：新增 amap-js 状态、768 标签用例

### P4 严格 Live 验证与部署
- `scripts/verify-live-api-chain.mjs`：新增 planSession 一致性、sourceAudit id 唯一、Markdown 无 rules 降级/无"暂无可核验路线"/无 raw enum、天气 amap、路线 amap 检查
- `scripts/verify-live-api-chain.test.mjs`：新增 source-contract 违规用例

---

## 2. 各问题根因与修复

| # | 现象 | 根因 | 修复 |
|---|---|---|---|
| 1 | 顶部"规则引擎（rules）"与详细来源 DeepSeek/Serper/高德并存；正文"暂无可核验路线"但渲染了真实路线 | `orchestrateProgressiveTurn` 先构造 rules draft，服务增强只 push 审计并更新顶层 metadata，`replyMarkdown`/`planSession.timeline` 仍是 rules 版 | 最终组装阶段以 Writer 最终状态重建 replyMarkdown、timeline、planSession、detailedGuide 与 sourceAudit；rules 草稿中的 route/weather 降级审计在真实结果存在时被替换 |
| 2 | sourceAudit 同时出现"路线·rules"与"用户所选交通路线·amap" | rules draft 的 `source-route-unavailable` 未被移除 | `mergeSourceAudit` 按 id 合并 + 真实路线存在时剔除 `source-route*`/`source-weather*` 旧条目；`source-route` 的 source 由最终状态决定（amap/rules） |
| 3 | 详细攻略显示 twoToThree / transit | confirmedInputs 直接渲染协议枚举 | `planningLabelService` 统一映射，确认卡与详细攻略复用；DOM 测试断言无 raw enum |
| 4 | 无证据的"必须预约/开放时间/票价"被输出；verifier 只查 evidenceId 存在 | verifier 未校验具体事实 | VerifiedFact 契约 + 全区域精确事实扫描；非官方/curated 摘要不能产生精确事实；来源冲突整类剔除；不合法时确定性安全文案 |
| 5 | 768×1024 280px 侧栏挤压探索标签逐字竖排 | 侧栏断点 768 且 segmented 无 nowrap | 侧栏/底部导航断点移到 lg(1024)；抽屉+历史按钮同步；segmented nowrap；探索 header 与设置双栏延迟到 lg |
| 6 | 深色设置页导航对比度不足 | `.settings-page .ui-panel` 半透明白覆盖使 night 下导航面板接近白色 | 删除该覆盖；active 项 surface-strong+line-strong；E2E 断言 active 与面板背景不同且 inactive ≥4.5:1 |
| 7 | "高德 JS 地图"永久"正在检查" | 状态仅由环境变量决定，无加载结果通道 | `AmapBrowserHealth` 真实记录加载成功/失败/超时；设置页显示"已配置 · 在线/不可达/降级"；E2E 验证离开 checking |
| 8 | 远端 travel-agent 早于本地代码 | 部署时间 2026-08-14 < 本轮 08-17 | 本地测试全部通过后从唯一工作区部署：travel-agent v7、llm-proxy v12（prompt 有变化，故一并部署） |

---

## 3. 测试命令、退出码与数量（最终运行，全部退出码 0）

| 命令 | 退出码 | 结果 |
|---|---|---|
| `npm run harness` | 0 | 104 精选 / 240 打包 POI / 24227 OSM 记录 |
| `npm test` | 0 | **153 tests**（56 文件） |
| `npm run build` | 0 | tsc + vite 通过 |
| `npm run verify:live` | 0 | `fullProviderReady: true` |
| `npm run test:agent-console` | 0 | 16 passed |
| `npm run test:e2e` | 0 | **38 passed** |
| `npm audit --audit-level=high` | 0 | 1 low（esbuild dev-only） |
| `git diff --check` | 0 | 无空白错误 |
| `git worktree list --porcelain` | 0 | 仅 `/Users/soda/Code/travel` 一条 |

新增用例：travel-agent 契约 2、verified-facts 5、planningLabel 4、DetailedGuideCard 1、verify-live 契约 1、E2E 5（最终 AI 攻略一致性、amap-js 健康、768 标签、深色导航对比度、drawer/控制台）。

## 4. Live provider 状态（不含任何 Key）

- Travel Agent V2：200、`agent-turn.v2`/`guide`、provider=`deepseek`、model=`deepseek-chat`、generationSource=`ai`
- planSession 与顶层完全一致（ai/deepseek/deepseek-chat/live）；`mapStateConsistent=true`、`sourceAuditIdsUnique=true`
- `markdownHasRulesFallback=false`、`markdownHasUnverifiedMapText=false`、`markdownHasRawEnum=false`
- 路线审计 `source-route · amap`（live 真实高德）；天气审计按可用性为 `amap`/`weather`，available 日期全部来自 amap
- Serper 检索 success；高德 weather/POI/route 真实返回；inspiration safeLinks/summariesBounded 通过

## 5. 浏览器人工路径（真实浏览器，非 fixture）

- 新建会话 → 输入"我想去南锣鼓巷" → 选 2–3 人 → 选择真实日期 → 搜索并选择真实"北京站"高德候选 → 选公共交通 → 确认前无生成链 → 确认后真实远端生成成功（真实 AI + 真实高德天气 + 真实高德公交路线）
- 攻略顶部徽标：`deepseek / deepseek-chat`，无"规则引擎"；地图状态徽标"高德实时路线"
- 详细攻略：人数"2–3 人"、交通"公共交通"，DOM 无 twoToThree/transit
- 天气卡：日期 + 多云 + 23–32°C + 高德天气；高德路线地图渲染真实底图与公交线路
- sourceAudit 五条：user / serper / amap(天气) / amap(路线) / deepseek，无重复
- 设置页深色：导航 active 项可区分，inactive 对比度 ≥4.5:1；服务状态"高德 JS 地图"离开 checking（不可达时显示明确错误）
- 768×1024 探索标签单行不换行；390×844 历史抽屉正常

## 6. 截图（绝对路径）

`/Users/soda/Code/travel/docs/acceptance/screenshots/final-remediation-2026-08-17/`：
```
landing-1440x900.png            guide-top-1280x720.png
guide-weather-route-1280x720.png  explore-markers-1440x900.png
footprint-explore-768x1024.png  settings-dark-1280x720.png
mobile-drawer-390x844.png
```
（既有 `agent-console/*.png` 与 `final-audit-2026-08-17/` 未动。）

## 7. 远端 Functions 版本与部署时间（从 /Users/soda/Code/travel 部署）

- `travel-agent`：VERSION **7**，UPDATED_AT **2026-08-17 09:29:57 UTC**
- `llm-proxy`：VERSION **12**，UPDATED_AT **2026-08-17 09:30:15 UTC**
- 依据：llm-proxy 本轮修改了 `detailed-guide-contract.ts` 的模型指令（新增 verifiedFacts 约束），属于代码变化，故一并部署；请求/响应结构未变。

## 8. 数据库 CLI 直连问题

`npx supabase migration list --linked` 仍报 `failed to connect to postgres ... Connection terminated unexpectedly`（direct Postgres 连接被终止）。已如实记录为 CLI 直连审计问题；本轮无新增 schema（VerifiedFact 为函数内类型），未创建迁移、未 db push、未重置数据库、未要求重新生成密码。关键表 REST 只读审计（places / visit_records / guide_runs / plan_sessions / conversations / conversation_messages / trips / trip_items / feedback_items）全部 HTTP 200。

## 9. 未解决的客观阻塞

- `supabase migration list --linked` 的直连 Postgres 问题（如上，不影响本轮 Edge Function 与前端交付）。
- 无其他阻塞。本轮未 push、未提交 git，等待用户决定。
