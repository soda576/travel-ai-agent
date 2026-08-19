# 去哪玩最终核验与清理记录（2026-08-18）

工作区：`/Users/soda/Code/travel`；分支 `main`；仅一个 Git worktree。未提交、未推送、未部署，保留核验前已有的全部未提交改动。

## 本轮修复与清理

- 修复预约事实校验：`需要预约`、`无需预约` 必须与已核验事实保持相同语义；同义的肯定预约表述不再被误判为来源冲突。
- 删除仅被自身测试引用、生产链路未调用的精确事实清洗函数和常量。
- 删除未接入 `package.json`、与现有 Playwright 截图流程重复的一次性截图脚本。
- 收紧内部导出：规划标签映射表和通用映射函数改为模块私有，仅保留页面实际使用的标签函数。
- 高德浏览器健康状态在单次状态计算中只读取一次，避免同一快照重复取值。
- 设置页不再把 Functions 网关可达等同于 LLM 在线；模型密钥、额度和生成能力明确标为需在实际规划时验证。
- `sourceAudit` 合并函数复用现有契约类型，移除重复匿名类型定义。

## 自动验收

| 命令 | 结果 |
|---|---|
| `git diff --check` | 通过 |
| `npx tsc -p tsconfig.app.json --noEmit --noUnusedLocals --noUnusedParameters` | 通过 |
| `npm test` | 57 个文件、156 个测试通过 |
| `npm run build` | 通过 |
| `npm run harness` | 104 个精选地点、240 个打包 POI、24,227 个 OSM POI，检查通过 |
| `npm run test:agent-console` | 16 个测试通过 |
| `npm run test:e2e` | 38 个测试通过 |
| LLM 状态修正后相关 E2E | 高德健康 1 个、主题与设置 3 个测试通过 |
| `npm audit --audit-level=high` | 通过；仅 1 个开发依赖的 low 风险提示 |
| `npm run verify:live` | 未通过：DeepSeek/LLM 端点返回 HTTP 402；其余高德、地点、Serper、Travel Agent 网关均返回 200 |

## 浏览器人工路径

- 1440×900 首页：网站级首屏、规划入口、账号面板正常，无横向溢出。
- 1280×720 新会话：输入目的地后逐步询问同行人数、日期、出发地和交通方式；确认前不显示攻略生成链。
- 1280×720 完整规划：当前 DeepSeek 402 时明确显示 rules 来源；不冒充 AI，不输出未经核验的精确预约、票价或营业时间。
- 768×1024 探索页：侧栏隐藏，标签保持单行，地图和地点列表布局正常。
- 1280×720 设置页：通过真实 SPA 地图加载后，高德 JS 状态显示在线；Supabase、Web 服务、OSM 状态可读。
- 浏览器控制台：无 error / warning。

截图目录：`docs/acceptance/screenshots/final-verification-2026-08-18/`。

## 客观外部阻塞

`npm run verify:live` 的唯一失败项是远端 LLM 返回 HTTP 402。前端公开配置和 Functions 网关可访问；Travel Agent 正确返回 `generationSource=rules`，没有把失败伪装为 DeepSeek 成功。恢复真实 AI 生成需要在 DeepSeek 服务端处理余额、额度或账户计费状态，然后重新运行 `npm run verify:live`。本轮未改动或输出任何密钥。
