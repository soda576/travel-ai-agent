# DeepSeek Harness 执行提示词：去哪玩全站黑白极简重设计

下面整段内容可以直接复制给 DeepSeek Harness。不要删减“唯一工作区”“功能冻结”“执行顺序”和“完成定义”。

---

你现在负责在现有项目中完整实施“去哪玩”全站黑白极简重设计。用户已经确认设计方向，不需要再次做视觉方向讨论，也不要只输出分析或新的计划；请直接按既有计划从 Task 1 连续实施到 Task 11，并以完整自动测试、真实服务验收和浏览器截图作为完成证据。

## 唯一工作区：最高优先级

你只能在以下目录工作：

```text
/Users/soda/Code/travel
```

开始时必须运行并报告非秘密结果：

```bash
cd /Users/soda/Code/travel
pwd
git worktree list
git status --short --branch
git log -3 --oneline
```

硬性要求：

- 必须直接使用当前 worktree 和当前分支。
- 禁止创建任何新 worktree、branch、clone、仓库副本、临时项目或 `new-plan` 目录。
- 禁止修改 `/Users/soda/.codex/worktrees` 或项目内 `.worktrees`。
- 禁止 `git reset --hard`、`git clean`、`git checkout --`、批量恢复、覆盖或删除用户文件。
- 不得把项目复制到其他目录执行。
- 每次运行命令前确认 cwd 仍是 `/Users/soda/Code/travel`。
- 本地参考目录 `elevenlabs-brand-package/` 仅用于视觉参考，不要移动、删除、暂存或提交。

如果 `git worktree list` 显示不止当前这一条项目 worktree，立即停止并报告，不要自行创建或切换。

## 必读文件

开始修改前按顺序完整阅读：

1. `/Users/soda/Code/travel/AGENTS.md`
2. `/Users/soda/Code/travel/docs/design/brand-spec.md`
3. `/Users/soda/Code/travel/docs/superpowers/specs/2026-08-15-monochrome-product-redesign-design.md`
4. `/Users/soda/Code/travel/docs/superpowers/plans/2026-08-15-monochrome-product-redesign.md`
5. `/Users/soda/Code/travel/elevenlabs-brand-package/DESIGN.md`
6. `/Users/soda/Code/travel/elevenlabs-brand-package/variables.css`
7. `/Users/soda/Code/travel/elevenlabs-brand-package/tokens.json`
8. `/Users/soda/Code/travel/elevenlabs-brand-package/页面素材/` 下全部图片
9. 当前 `src/App.tsx`、`src/index.css`、`src/components/layout/`、`src/components/ui/`、`src/components/agent/`、`src/pages/`、`tests/e2e/`。

文档与代码发生冲突时，以 `AGENTS.md` 的生产约束、当前代码事实和 2026-08-15 design/plan 为准。不要恢复已经删除的随机推荐或独立收藏页面。

## 已批准的视觉方向

这是一次全站重设计，不只是首页换皮：

- 公开首页、登录和合规页采用 ElevenLabs 式编辑排版：暖白底、大字号、宽留白、细边框、近黑主按钮。
- 登录后 Agent、探索、足迹、行程、地点详情、设置和管理页采用 DeepSeek Harness 式黑白任务工作台。
- 对话历史从右侧迁移到左侧，并与导航组成统一工作区；展开约 280px，折叠约 72px。
- 普通 UI 只使用黑、白、暖灰和一个低饱和冷色 focus。
- 地图、真实地点照片、天气和语义状态可以保留必要颜色。
- 行程单改为列表优先；足迹取消粉黄绿蓝统计宫格。
- 设置采用内部左侧导航，但仍是网站页面；禁止在浏览器中输入服务器私钥。
- 完整支持 light、dark、跟随系统、桌面、平板和手机。

不要复制 ElevenLabs 或 DeepSeek 的 Logo、鲸鱼图标、产品截图、文案、红黄绿桌面窗口装饰、专有字体或品牌素材。保留“去哪玩”名称和项目现有 Compass 产品标记。

## 功能冻结：不得因视觉重构破坏

以下已经通过验收，必须保持行为和数据契约：

1. `/travel-agent` 统一服务入口、DeepSeek Writer、Serper 检索、真实来源审计。
2. 高德 POI、地理编码、天气和真实起终点路线。
3. 没有真实坐标时诚实降级，不向高德发送 mock/estimated 坐标。
4. Agent 逐步询问人数、日期、出发地和交通方式；确认后才生成攻略。
5. 会话消息、planning state、guide run 刷新恢复和跨页面后台运行。
6. 探索地图 Marker 与列表联动；“以此规划”创建独立新 conversation。
7. 足迹真实月份日历、日期筛选、真实地图和游客/登录用户数据闭环。
8. 行程保存、节点完成、行程完成和 visit_records 写入。
9. Supabase 登录、云同步、服务状态与本地 fallback。
10. legacy route redirect、ARIA、`data-testid` 和现有 E2E 路径。

不要修改 Edge Function 请求/响应结构、数据库 migration、RLS、secrets、远端部署或 service 数据模型。视觉适配若暴露功能回归，先写测试，只修复与 UI 迁移直接相关的问题。

## 安全要求

- 不读取或输出 `.env.local`、`apikey.txt`、数据库密码、API Key、Supabase URL/ref、anon key 或 token 内容。
- 可以检查变量是否存在，但不得打印值。
- 不将私密 Key 写入前端源码、CSS、localStorage、文档、截图、构建产物或设置表单。
- 不执行 `supabase db push`、migration、Edge Function deploy、远端 secrets 修改或数据删除。
- 不 push、不创建 PR，除非用户后续明确授权。

## 执行方法

严格执行：

```text
docs/superpowers/plans/2026-08-15-monochrome-product-redesign.md
```

按 Task 1 → Task 11 顺序连续完成。每个 Task 必须：

1. 先增加最小失败测试或 Playwright 断言。
2. 运行目标测试，确认失败原因对应计划目标。
3. 实现最小且兼容的视觉/布局修改。
4. 运行目标测试、`npm run build` 和 `git diff --check`。
5. 检查 `git status --short`，只暂存本 Task 文件。
6. 禁止 `git add .`、`git add -A`、`git commit -am`。
7. 每个 Task 独立提交，记录提交号和验证结果。
8. 一个 Task 未通过不得进入下一个 Task。

用户已经批准整个设计范围，不要每完成一个 Task 就暂停等待确认。只有以下情况才停止并报告：

- 需要删除用户数据或执行远端数据库操作。
- 需要新权限、私钥或外部部署授权。
- 当前代码事实与设计计划存在会改变产品行为的重大冲突。
- 同一个客观外部阻塞经过安全重试仍无法继续。

## 实现重点

### 样式架构

- 建立 `src/styles/design-tokens.css`、`foundations.css`、`workspace.css`、`components.css` 和必要的 `pages.css`。
- `src/index.css` 最终只作为 Tailwind 和样式入口，不继续堆叠所有页面规则。
- 使用 `--qn-*` token 驱动 light/dark；迁移期旧 token 只能单向 alias。
- 清除旧 `#20B8E8`、`#2FA66A`、`#F5FBFF`、彩色统计卡、大面积渐变和无语义 Sparkles。
- 不通过大量 `[class*=...] !important` 修复暗色主题。
- 控件 8px、面板 12px、重点容器 16px；取消全站默认 24–32px 大圆角。
- 默认无阴影；只有浮层和 Composer 使用一层低透明阴影。

### 左侧工作区和历史

- 桌面展开侧栏约 280px，折叠约 72px。
- `/app` 左侧显示全局导航、新建对话、历史分组、城市、设置和账户。
- 删除 ConsoleHomePage 当前右侧历史栏，让聊天区占满剩余空间。
- 新建、选择、重命名、删除、刷新恢复和 URL conversation ID 必须继续工作。
- 移动端历史从左侧 drawer 打开，支持 Escape、遮罩关闭和焦点恢复。

### Agent

- 用户消息近黑底白字；Agent 消息使用中性文档排版。
- Clarification、日期、地点、偏好和确认卡统一 geometry，但保留真实交互。
- Composer 固定在聊天区域底部，不被移动导航遮挡。
- 执行链只在确认生成后出现；完成后可折叠；不展示内部思维链。
- 详细攻略按文档结构展示天气、时间轴、交通、预算、避坑、备选、地图和来源，避免多层彩色卡套卡。
- `provider/model/generationSource/mapState/sourceAudit` 不能丢失或被视觉隐藏。

### 探索、地图和足迹

- 桌面为 sticky 真实地图＋右侧独立滚动结果栏；移动端在地图/结果之间切换。
- 地图是页面主要色彩区域；结果卡使用中性选中态。
- Marker、POI、无 Key 和降级行为不变。
- Inspiration 继续显示真实 `sourceUrl`、摘要和来源。
- 足迹统计改为单色数字＋分隔线；真实日历、筛选、地图和记录闭环不变。

### 行程、地点与设置

- 行程列表优先，详情保留时间轴、路线、天气和完成操作。
- 地点详情为正文主栏＋sticky actions，真实来源和坐标状态可见。
- 设置采用内部导航：通用、账户与同步、服务状态、隐私与数据、反馈。
- 服务健康文案继续基于真实探测，不显示秘密。
- 所有 Modal/Drawer 使用统一 backdrop、surface、focus 和移动端高度。

## 必须保留和扩展的测试

不得删除或降低现有测试。新增 `tests/e2e/monochrome-redesign.spec.ts` 和设计契约测试，至少覆盖：

1. light/dark token 与主题持久化。
2. sidebar 展开/折叠宽度和左侧历史。
3. 新建/选择/重命名/删除 conversation。
4. Agent 逐步澄清、确认后生成、刷新恢复、跨路由后台完成。
5. DeepSeek/rules 来源、目的地匹配、天气和地图状态。
6. 探索 Marker、结果卡、独立 scrollbar 和以此规划新会话。
7. 足迹日历、筛选、地图和记录。
8. 行程列表、详情、完成和足迹写入。
9. 设置内部导航、服务状态、Modal 和主题。
10. 390×844、768×1024、1280×720、1440×900 无横向溢出。
11. icon-only 按钮 accessible name、drawer/modal Escape 与焦点恢复。

不要使用纯图片 diff 作为唯一判断。必须同时断言 DOM 语义、交互、geometry、溢出和业务结果。

## 最终验证

全部 Task 完成后从新鲜终端按顺序运行：

```bash
cd /Users/soda/Code/travel
npm run harness
npm test
npm run build
npm run verify:live
npm run test:e2e
npm run test:agent-console
npm audit --audit-level=high
git diff --check
git status --short
git worktree list
```

任何命令非 0 都不能宣布完成。修复后必须重新运行完整列表。

`verify:live` 必须继续证明：

- Travel Agent V2 返回成功。
- AI 来源为真实 DeepSeek 或明确 rules fallback。
- Serper 检索、天气、高德 POI 与真实路线状态正确。
- 攻略 schema、Verifier 和 sourceAudit 通过。

不得把真实服务失败替换成 fixture 后宣称 live 通过。

## 截图与验收报告

按计划生成 `docs/acceptance/screenshots/monochrome-redesign/` 下的全部 light/dark、桌面/移动截图，并更新：

```text
docs/acceptance/monochrome-product-redesign-acceptance.md
```

最终报告必须包含：

- Task 1–11 的提交号。
- 所有测试命令、退出码、测试数量和 E2E 数量。
- 浏览器人工路径结果。
- 截图绝对路径。
- live provider 状态，但不包含秘密、URL 或项目 ref。
- 删除的旧视觉代码和保留的功能契约。
- 唯一 worktree 检查结果。
- 客观外部阻塞；不得用 blocker 掩盖未完成实现。

## 完成定义

只有同时满足以下条件才可以报告完成：

- 全部页面已经迁移，不是只改首页或 Agent。
- 全站使用统一黑白极简 token，light/dark 都成立。
- 对话历史在左侧，展开/折叠/移动 drawer 全部正常。
- 旧蓝绿渐变、彩色统计宫格和暗色 `!important` 补丁已清除。
- 所有业务功能、真实 API、Supabase 应用链路和来源审计仍通过。
- 全部自动测试、真实服务验证、浏览器 E2E、截图和验收报告齐全。
- 仍然只有 `/Users/soda/Code/travel` 这一个 worktree。

现在开始。先输出：当前 cwd、当前 HEAD、唯一 worktree 检查、现有 dirty 文件保护清单、基线命令计划和 Task 1 的 RED 测试；然后直接实施，不要再次要求用户确认已批准的设计方向。

---
