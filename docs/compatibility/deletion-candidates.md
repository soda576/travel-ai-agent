# 兼容性与未删除候选声明 (Deletion Candidates Record)

**项目名称**: 去哪玩 (Travel Agent Console)  
**记录日期**: 2026-08-11  
**状态**: 已按用户确认完成首轮清理

根据 `AGENTS.md` 的“兼容性保护”原则与主规划约束：
> “未经用户确认，不得删除现有页面、路由、service、数据库表、迁移或用户数据。发现删除候选，只记录到 docs/compatibility/deletion-candidates.md，本轮不要删除。”

---

## 1. 清理结论

2026-08-15 已删除不再使用的随机推荐页、独立收藏页、隐藏旧导航及其专用展示代码。旧 URL 保留安全重定向；数据库表、迁移和已有用户数据未删除。

---

## 2. 保留并兼容的既有路由与页面

| 路由路径 | 对应组件 / 页面 | 兼容状态 |
| :--- | :--- | :--- |
| `/` | `LandingPage.tsx` | 新增独立营销首页，与 `/app` 主控制台完美分离 |
| `/app` | `ConsoleHomePage.tsx` | Agent 四版块控制台主入口 (对话与即时规划) |
| `/app/explore` | `ExplorePage.tsx` | 灵感发现墙，底层无缝整合 `FootprintPage.tsx` 足迹 |
| `/app/trips` | `TripsConsolePage.tsx` | 行程管理单控制台，保持并扩展可执行视图 |
| `/app/settings` | `SettingsPage.tsx` | 设置与服务治理页，扩充服务看板与合规入口 |
| `/plan` | `PlanEntryPage.tsx` | 保留兼容旧路线入口 |
| `/planner` | `PlannerPage.tsx` | 保留兼容旧行程规划主页 |
| `/random` | 重定向 `/app/explore` | 随机推荐功能已移除 |
| `/wishlist` | 重定向 `/app` | 独立收藏页已移除 |
| `/footprint` | `FootprintPage.tsx` | 保留兼容旧足迹相册页 |
| `/privacy`, `/terms`, `/sources`, `/feedback` | 各种合规与反馈页 | 100% 保持访问畅通 |

---

## 3. 潜在重构/清理候选 (仅供未来版本评估，本轮零删除)

如未来开启新一轮重大清理，以下文件可作为**评估候选**（非强制）：
1. `src/pages/PlanEntryPage.tsx`：已被 `/` 营销页和 `/app` 对话输入器全面超越，现保留作为 `/plan` 备用路由。
2. `src/data/places.beijing.osm.ts`：打包的 240 个 OSM POI，可通过 `public/data/beijing-osm-poi-full.json` 懒加载覆盖，现保留作为离线无网络首屏同步种子。

*声明：以上候选在本轮交付中均已原封不动地保留并正常运行。*

---

## 3. 2026-08-15 黑白极简重构删除的旧视觉代码

视觉系统重构（`docs/superpowers/plans/2026-08-15-monochrome-product-redesign.md` Task 10）删除的旧样式，功能契约全部保留：

- `src/index.css` 从 3245 行精简至约 2700 行：
  - 删除 `:root[data-theme="night"]` 下针对 Tailwind class 字符串的 19 组 `[class*=...]` 暗色 `!important` 覆盖（工作台与营销两段），暗色改由 `--qn-*` token 驱动。
  - 删除马卡龙彩色统计块：`.place-grid > .ui-panel:nth-child(4n+1..4)`（粉/黄/绿/蓝）、`.footprint-stat:nth-child(1..4)`、`.footprint-preference`、`.footprint-aside` 黄蓝面板、`.settings-count-card:nth-of-type(2..4)`。
  - 删除黄油/蓝绿渐变：`.place-detail-hero`、`.auth-page-note`、`.brand-mark`、`.marketing-shell` 三层径向渐变、route-journey aurora 彩色光斑（改为中性低透明）。
  - `.marketing-header nav` 响应式隐藏规则移除 `!important`。
  - `.landing-*` 区块精简为编辑式（保留 hero-rise 入场动画、`landing-reveal` 滚动显现与 `is-visible` 状态、`route-journey` 路线路径动画）。
- 保留的例外（功能性/兼容必需）：
  - `prefers-reduced-motion` 块中的 `!important`（规范要求，非暗色修补）。
  - `.route-journey-*` SVG 路线动画与响应式适配（landing-page E2E 依赖 `route-journey-path` 动画）。
  - `src/index.css` 中仍被引用的旧布局类（`.place-detail-*`、`.footprint-*`、`.auth-page-*`、`.planner-*`、`.inspiration-*` 等），全部由旧变量体系驱动，light/dark 均成立；页面级新样式由 `src/styles/*.css` 提供。
- TSX 侧硬编码旧色清零：`#20B8E8` / `#2FA66A` / `#F5FBFF` / `#12201F` / `#586B69` / `#101514` / `#087A9D` / `#EAF8FC`、`gradient-to-tr`、`rounded-3xl`、`shadow-2xl` 在 `src/**/*.tsx` 中 0 匹配；`src/index.css` 中 0 匹配。
