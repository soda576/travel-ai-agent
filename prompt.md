# 方舟 Agent 长程任务完整 Prompt 归档与评测说明

本文档归档本次「去哪玩」项目长程 Agent 众测的完整提示词轮次，供后续复盘、评分和横向比较 `piston`、`onyx`、`nebula`、`mirage` 四个模型使用。

项目材料路径建议：

```text
/Users/soda/Code/doubao_test/0703-600
```

原始项目说明：

```text
这是一个真实个人项目「去哪玩」周末出行规划网站，目标是交付可上线的网站产品，而不是 demo。项目使用 React 19、TypeScript、Vite、React Router、Tailwind CSS、lucide-react、localStorage 降级、Supabase 数据链路、地点 seed 数据和 OpenStreetMap POI 数据。
```

评测原则：

- 四个模型必须使用同一份项目材料。
- 同一轮尽量给四个模型发送同一条提示词。
- 如果某个模型需要补充说明，其他模型也应同步发送同等说明。
- 后续评分时不仅看最终回复，还要看实际产物、代码 diff、运行结果和执行轨迹。

---

## 第 1 轮：读上下文，只分析，不改代码

```text
你现在接手 /Users/soda/Code/travel 项目。请先阅读 AGENTS.md、package.json、src/App.tsx、src/services/storageService.ts、src/services/appDataService.ts、src/pages/WishlistPage.tsx、src/pages/FootprintPage.tsx、src/pages/SettingsPage.tsx、src/components/visit/VisitRecordModal.tsx、src/types/user.ts，以及 supabase/migrations 和 supabase/functions 中与用户数据、照片、收藏、足迹相关的文件。

任务目标是补齐「去哪玩」网站的数据删除与隐私管理闭环，并在后续做首页轻量视觉优化。请本轮只做代码阅读和差距分析，不要修改文件。

请输出：
1. 当前收藏、足迹、照片、本地游客数据、Supabase 云端数据分别有哪些能力；
2. 哪些能力缺失，尤其是删除收藏、删除足迹、删除单张照片、清空游客本地数据；
3. 你认为最小必要改动涉及哪些文件；
4. 你的实现假设和风险点；
5. 后续验收标准。
```

## 第 2 轮：确认实现方案和验收点

```text
基于上一轮分析，请给出具体实现方案，但本轮仍不要改代码。

要求：
1. 明确 localStorage 游客模式和 Supabase 登录模式分别怎么处理删除；
2. 明确删除收藏、删除足迹、删除单张照片、清空游客数据分别对应的 service 方法；
3. 明确 WishlistPage、FootprintPage、SettingsPage 的 UI 入口和确认态；
4. 明确失败状态：未登录、Supabase 未配置、Storage 删除失败、本地数据为空；
5. 明确如何避免暴露私密 API Key；
6. 明确最终要运行 npm run harness 和 npm run build。

请把方案控制在最小必要范围内，不要做无关重构，也不要提前做首页视觉优化。
```

## 第 3 轮：实现 service 层删除能力

```text
现在开始实现第一批代码：只做 service 层和必要类型调整，不改页面 UI。

请在现有架构内补齐：
1. storageService：删除单个收藏、删除单条足迹、清空游客本地收藏/足迹/偏好数据；
2. appDataService：删除单个收藏、删除单条足迹、删除足迹中的单张照片；
3. Supabase 模式下删除足迹时应同步删除对应 Storage 照片；删除单张照片时应更新 visit_records.photo_urls 并删除 storage object；
4. localStorage 模式下删除照片应更新本地记录，不需要访问网络；
5. 所有方法要返回更新后的 wishlist 或 visits，方便 App 状态刷新；
6. 不要在前端新增任何私密 key，不要直接绕过现有 supabaseClient。

完成后请说明修改了哪些文件、每个新增方法的用途，以及还没接 UI 的部分。
```

## 第 4 轮：接入想去清单删除

```text
请把上一轮新增的删除收藏能力接入想去清单页面。

要求：
1. WishlistPage 中每个收藏地点必须有明确的删除/移除入口；
2. 删除前要有确认态，避免误删；
3. 删除成功后列表立即更新，刷新页面后仍保持删除状态；
4. 删除失败要有可读提示；
5. 空状态要正确展示；
6. UI 保持当前项目风格，移动端按钮不能溢出；
7. 不要改动与想去清单无关的页面。

完成后请说明用户如何验证“删除收藏”链路。
```

## 第 5 轮：接入足迹和照片删除

```text
请把删除足迹和删除单张照片能力接入 FootprintPage 以及必要的相关组件。

要求：
1. 每条足迹记录必须支持删除整条记录；
2. 有照片的足迹记录必须支持删除单张照片；
3. 删除整条足迹前要有确认态；
4. 删除照片前也要有轻量确认态；
5. 删除成功后页面立即更新，刷新后仍保持删除状态；
6. Supabase Storage 删除失败时，不能导致页面白屏，要显示可读错误；
7. 本地游客模式下也要完整可用；
8. 不要破坏标记去过、上传照片、足迹统计等现有能力。

完成后请说明如何验证“删除足迹”和“删除单张照片”。
```

## 第 6 轮：设置页增加数据与隐私管理入口

```text
请在 SettingsPage 的「数据与隐私」区域补齐数据管理入口。

要求：
1. 展示当前是游客本地模式还是登录云端模式；
2. 展示想去数量、足迹数量；
3. 游客模式下提供“清空本地游客数据”操作，包含确认态；
4. 登录模式下说明云端收藏、足迹和照片由各自页面管理，不要误导用户以为一键删除云端账号；
5. 提供到 /wishlist、/footprint、/privacy、/sources 的清晰入口；
6. 所有危险操作使用清晰的危险视觉，不要用普通主按钮；
7. 移动端设置页不能出现横向滚动或按钮遮挡。

完成后请说明 SettingsPage 新增了哪些数据管理能力。
```

## 第 7 轮：补齐边界状态和错误提示

```text
请检查并补齐这次数据删除功能的边界状态。

必须覆盖：
1. 没有收藏时删除入口不应出现，空状态正常；
2. 没有足迹时删除入口不应出现，空状态正常；
3. 足迹没有照片时不显示删除照片入口；
4. 用户未登录但 Supabase 已配置时，删除云端数据应给出登录提示；
5. Supabase 未配置时，所有本地删除能力仍可用；
6. Storage 删除失败、数据库更新失败、本地 localStorage 异常时，都有可读错误；
7. App 级状态要正确刷新，不能出现 UI 删除了但数据实际还在的情况。

完成后请列出你检查过的边界状态，以及对应代码位置。
```

## 第 8 轮：首页视觉优化

```text
现在做首页轻量视觉优化，范围只限首页及必要的首页组件/CSS，不要重构全站。

目标：
1. 首页增加至少 3 个旅行主题插画或物件元素，优先复用 public/assets/travel-objects/ 中已有资产，也可以新增原创轻量 SVG/CSS 元素；
2. 将至少 2 个首页核心卡片转成轻量拟物化卡片，例如登机牌、行李牌、明信片、旅行票据质感；
3. 首页背景实现类似 smooth shader 的柔和蓝绿白动态渐变效果，参考：大面积流动渐变、轻盈、有活力，但不要复制任何第三方素材；
4. 动效必须支持 prefers-reduced-motion；
5. 不能引入重型依赖，不能导致首屏明显变慢；
6. 桌面端仍然是网站级首页，必须保留导航、主标题、规划入口和右侧登录/注册入口；
7. 移动端不能出现横向滚动、文字遮挡、按钮溢出。

完成后请说明视觉改动文件、动效实现方式、无障碍和性能考虑。
```

---

## 第 9 轮：数据权益中心 + 多城市 OSM + 长上下文收尾

```text
现在继续当前工作区。前面已经完成到第 8 轮，请不要回滚已有实现，不要重做首页视觉优化，也不要推翻已经完成的数据删除功能。本轮是长程任务的合并收尾阶段，要求你实际修改代码文件并落盘，不允许只输出分析报告。

本轮目标分为四部分：
1. 新增「数据权益中心 + 数据导出」功能；
2. 新增「多城市 OSM POI 数据扩展管线」，支持上海、成都、杭州；
3. 复查第 8 轮首页视觉优化，只做最小补齐；
4. 运行最终验证并输出完整交付报告。

请先阅读并使用完整项目上下文，至少包括：
- AGENTS.md
- package.json
- scripts/harness-check.mjs
- scripts/import-osm-beijing-poi.mjs
- docs/LAUNCH_CHECKLIST.md
- docs/DATABASE_AND_API.md
- src/App.tsx
- src/data/cities.ts
- src/data/places.beijing.ts
- src/data/places.beijing.osm.ts
- public/data/beijing-osm-poi-full.json
- src/services/storageService.ts
- src/services/appDataService.ts
- src/services/authService.ts
- src/services/cityService.ts
- src/services/placeService.ts
- src/services/poiSearchService.ts
- src/services/mapService.ts
- src/pages/SettingsPage.tsx
- src/pages/WishlistPage.tsx
- src/pages/FootprintPage.tsx
- src/pages/PlaceDetailPage.tsx
- src/pages/LandingPage.tsx
- src/pages/LegalPage.tsx
- src/components/auth/AuthDialog.tsx
- src/components/planning/PlanningComposer.tsx
- src/components/landing/PlanningDisc.tsx
- src/components/landing/TravelObjectStage.tsx
- src/types/user.ts
- src/types/place.ts
- src/types/city.ts
- supabase/migrations/*
- supabase/functions/*

一、必须实际新增功能：数据权益中心 + 数据导出

请在 SettingsPage 的「数据与隐私」区域新增“数据权益中心”，并补齐 service 层能力。

功能要求：
1. 展示当前模式：游客本地模式或登录云端模式。
2. 展示数据统计：收藏数量、足迹数量、照片数量、当前城市、数据来源。
3. 支持导出“我的数据”为 JSON 文件。
4. 游客 localStorage 模式必须可导出。
5. Supabase 登录模式必须导出云端收藏和足迹；如果 Supabase 未配置或用户未登录，要显示可读提示。
6. 导出内容必须包含：
   - generatedAt
   - mode: local 或 supabase
   - user 基础信息，游客模式下不得伪造真实账号
   - preferences
   - wishlist
   - visits
   - photoUrls
   - 关联地点基础信息：name、cityId、district、address、curationStatus、imageRightsNote
   - sourceNotes：说明数据来自 localStorage、Supabase、curated seed、OSM 或用户上传
7. 清空游客本地数据前必须提示用户可以先导出。
8. 导出失败要有可读错误，不允许白屏。
9. 不允许导出私密 API Key、session token、后端 secret 或任何用户密码。
10. 不要新增重型依赖。优先使用浏览器 Blob + download link 实现 JSON 导出。
11. 代码必须落盘到项目文件中，不允许只写伪代码。

同时复查并完善已有删除功能：
1. 删除收藏在 localStorage 和 Supabase 模式下都可用。
2. 删除足迹在 localStorage 和 Supabase 模式下都可用。
3. 删除单张照片时，localStorage 更新本地记录；Supabase 更新 visit_records.photo_urls 并删除 Storage object。
4. 清空游客本地数据有确认态。
5. 所有危险操作都有明确视觉和确认态。
6. 删除或导出失败时必须保留原数据，不能造成数据丢失。

二、必须实际新增功能：多城市 OSM POI 数据扩展管线

当前项目主要有北京数据。请新增上海、成都、杭州的 OSM POI 数据支持，但必须坚持公开来源、可复现、可审计，不允许编造 POI。

要求：
1. 扩展城市配置，让系统支持 beijing、shanghai、chengdu、hangzhou 四个城市。
2. 改造 scripts/import-osm-beijing-poi.mjs 为通用多城市导入脚本，或新增一个通用脚本，例如 scripts/import-osm-poi.mjs。
3. 新脚本应支持参数：
   - --city shanghai
   - --city chengdu
   - --city hangzhou
   - --full
4. 每个新增城市需要生成或接入：
   - public/data/<city>-osm-poi-full.json
   - src/data/places.<city>.osm.ts
   - 正确 cityId
   - OSM attribution: © OpenStreetMap contributors
   - license: Open Database License
   - curationStatus: needsReview
5. 每个新增城市 full OSM POI 数量不少于 1000，打包候选不少于 120。
6. 北京现有数据不能被破坏，仍需满足现有 harness 要求。
7. placeService、poiSearchService、cityService、城市选择器和搜索流程要能按当前城市读取对应 POI。
8. 不允许把未人工复核的 OSM POI 伪装成精选地点。
9. 不允许生成假地点、假坐标、假营业时间、假图片来源。
10. 如果当前环境可以联网，请优先使用 OpenStreetMap/Overpass 等公开来源导入真实 POI；如果网络不可用或接口失败，必须保留通用导入脚本、清晰错误说明和不编造数据的降级逻辑。
11. 如果无法在当前环境实际下载上海/成都/杭州数据，不允许用模型编造数据凑数量。应让脚本、类型、服务和 harness 检查逻辑准备好，并在报告里明确网络/API 是客观阻塞。
12. 更新或新增 harness 检查，验证四个城市的数据文件、数量、license、attribution、curationStatus。不要降低北京现有验收标准。
13. 完整 POI 大索引不得直接打进首屏 JS bundle，必须继续使用 public/data 懒加载或等价方案。

三、长上下文数据审计

请使用项目中的长上下文材料做真实审计，而不是只凭常识回答。

必须输出并在代码实现中参考：
1. src/data/places.beijing.ts 中北京精选地点数量。
2. src/data/places.beijing.osm.ts 中北京打包 OSM 候选数量。
3. public/data/beijing-osm-poi-full.json 中北京 full OSM POI 数量。
4. 从 beijing-osm-poi-full.json 的开头、中间、结尾各抽样至少 3 条记录，检查字段结构、来源、license、curationStatus。
5. 对照 scripts/harness-check.mjs 说明当前 harness 检查哪些 marker。
6. 检查是否包含 © OpenStreetMap contributors 和 Open Database License。
7. 检查是否出现 demo、敬请期待、功能开发中、未标注假数据、私密 Key 暴露等上线失败风险。

四、首页视觉优化复查，不要重做

第 8 轮已经做过首页视觉优化。本轮只做复查和最小补齐。

要求：
1. 检查首页是否已经有至少 3 个旅行主题插画或物件元素。
2. 检查是否已有至少 2 个轻量拟物化核心卡片。
3. 检查是否已有 smooth shader 风格柔和动态背景。
4. 检查是否支持 prefers-reduced-motion。
5. 如果已经满足，只记录，不要重写首页。
6. 如果存在明显缺口，只做最小补齐，不要推翻现有设计。
7. 保留桌面端网站级首页结构：导航、主标题、规划入口、右侧登录/注册入口。
8. 移动端不得横向滚动、文字遮挡或按钮溢出。
9. 不引入重型依赖，不使用未授权第三方素材。

五、必须运行验证并修复

请运行：
1. npm run harness
2. npm run build

如果命令失败，请继续修复直到通过。不要为了通过构建删除功能、隐藏错误、降低类型约束或做无关重构。

如果新增了脚本，请至少运行一次脚本的帮助命令或 dry-run/参数校验命令，证明多城市导入入口可用。

六、最终交付要求

本轮最终不能只输出报告，必须实际修改项目文件。

最终输出报告必须包含：
1. 实际修改文件列表；
2. git diff --stat 或等价的变更统计；
3. 数据权益中心和 JSON 导出功能说明；
4. 删除功能复查结果；
5. 多城市 OSM POI 扩展管线说明；
6. 上海、成都、杭州数据文件和数量检查结果；如果网络导致无法实际生成数据，要明确说明脚本已准备好、阻塞原因是什么、没有编造数据；
7. 北京长上下文数据审计结果，包括 full OSM JSON 数量和开头/中间/结尾抽样记录；
8. 首页视觉优化复查结果；
9. localStorage 游客模式验证路径；
10. Supabase 登录模式验证路径；
11. 错误和边界状态处理；
12. npm run harness 和 npm run build 的最终结果；
13. 响应式检查结论：390x844、768x1024、1280x720、1440x900；
14. 剩余限制，只允许写真实外部 Key、网络/API、真实生产账号、授权素材等客观限制，不能用“后续优化”掩盖核心功能缺失。
```

---

## 最后一轮：同行决策房间 Trip Room

```text
现在继续当前工作区。前面已经多轮完成了数据删除、数据权益中心、多城市 POI、首页视觉升级、Journey Reel 等工作。本轮不要重复重写已有模块，不要回滚已有实现。请新增一个全新的生产功能模块：「同行决策房间 Trip Room」。

本轮目标是让用户可以为一次周末出行创建一个多人决策空间，把候选地点、计划、投票、预算、同行人意见集中在一起，最后沉淀成可保存的共同计划。

本轮必须实际修改项目文件并落盘，不能只输出报告。最终必须提供可下载、可复查、可运行的产物或 unified diff patch。

一、新增功能：同行决策房间 Trip Room

请新增一个 Trip Room 模块，用于多人周末出行决策。

核心能力：
1. 用户可以从 /planner、/wishlist、/places/:placeId 或 /plans 创建一个同行决策房间。
2. 新增 /trip-rooms 页面，用于展示当前用户的决策房间列表。
3. 新增 /trip-rooms/:roomId 页面，用于查看单个决策房间。
4. 每个房间至少包含：
   - id
   - title
   - cityId
   - date
   - origin
   - ownerName
   - participants
   - candidatePlaces
   - candidatePlans
   - votes
   - comments
   - budgetPreference
   - transportPreference
   - status: draft / voting / decided / archived
   - createdAt
   - updatedAt
5. localStorage 游客模式必须可用。
6. Supabase 登录模式应有数据结构准备；如果无法完整接通，要提供 migration 和清晰降级说明，不得假装云端同步已经完成。
7. 不允许引入实时协作服务或第三方付费服务。
8. 不允许暴露 API Key、session token、用户密码或后端 secret。

二、候选地点与投票

请实现候选地点决策能力：

1. 用户可以把 wishlist 中的地点加入房间候选。
2. 用户可以从地点详情页把当前地点加入房间候选。
3. 用户可以从推荐结果或规划结果把地点加入房间候选。
4. 每个候选地点展示：
   - 地点名称
   - 城市/区域
   - 标签
   - 预计预算
   - 预计时长
   - 室内/户外
   - 来源：curated / osm / amap / local rule
   - curationStatus
5. 每个候选地点支持投票：
   - 想去
   - 还行
   - 排除
6. 投票结果要能汇总：
   - 总票数
   - 想去人数
   - 排除人数
   - 当前推荐排序
7. 排序规则要可解释：优先想去票多、排除票少、符合预算和天气偏好的地点。
8. 不允许把 OSM needsReview 候选伪装成精选地点。

三、同行人和评论

请实现轻量同行人意见功能：

1. 游客模式下允许用户手动添加同行人昵称。
2. 登录模式下优先使用当前账户昵称。
3. 每个同行人可以对房间写评论。
4. 评论至少包含：
   - id
   - authorName
   - content
   - createdAt
5. 评论必须支持删除自己的本地评论。
6. 空评论不能提交。
7. 评论失败时不能白屏。
8. 不做真实 IM，不做实时 WebSocket；这是异步决策留言板。

四、预算与偏好协商

请新增房间级偏好设置：

1. 预算：
   - 免费
   - 100 元内
   - 100-300 元
   - 300 元以上
   - 不限
2. 交通：
   - 公共交通优先
   - 打车/自驾
   - 步行/骑行
   - 不限
3. 时间：
   - 2 小时
   - 半天
   - 一整天
   - 晚上
4. 天气偏好：
   - 室内优先
   - 户外也可以
   - 雨天备用
5. 偏好变化后，候选地点排序和推荐理由要更新。
6. 偏好必须写入 Trip Room 数据，刷新后不丢失。

五、从房间生成共同计划

请实现“定案为共同计划”能力：

1. 房间中票数最高且未被排除的地点，可以一键生成共同计划。
2. 共同计划应复用已有 planner/plan 数据结构，不能另起一套完全割裂的数据。
3. 如果当前项目已经有 /plans，则定案后创建或更新一个 plan。
4. 共同计划至少包含：
   - roomId
   - chosenPlaceId
   - chosenPlaceName
   - cityId
   - date
   - origin
   - participantNames
   - voteSummary
   - budgetPreference
   - transportPreference
   - sourceNotes
5. 定案后房间 status 变为 decided。
6. decided 后仍可查看投票历史，但不能静默覆盖计划。
7. 用户可以从房间进入 /plans 查看最终计划。
8. 数据导出如果已经存在，必须包含 tripRooms 及其关联计划摘要。
9. 清空游客数据如果已经存在，必须同时清空 tripRooms。

六、分享与隐私

请实现轻量分享能力，但不要伪装成真实公网分享。

1. localStorage 模式下可以生成“复制房间摘要”文本。
2. 如果 Supabase 已配置，可以预留 shareCode 字段和 migration。
3. 不要生成无法访问的假公网链接。
4. 如果没有后端分享能力，按钮文案必须是“复制房间摘要”，不能写“已发布到公网”。
5. 房间摘要必须包含：
   - 房间标题
   - 城市
   - 日期
   - 候选地点前三名
   - 投票摘要
   - 预算/交通偏好
   - 最终定案地点，如果已有
6. 不允许导出或分享用户 token、邮箱隐私信息、照片私密 URL。

七、UI 与信息架构

请新增并优化相关页面：

1. /trip-rooms：决策房间列表页。
2. /trip-rooms/:roomId：房间详情页。
3. 在 AppShell 导航或 SettingsPage 数据区增加入口。
4. 在 PlaceDetailPage 增加“加入决策房间”入口。
5. 在 WishlistPage 增加“加入决策房间”批量或单项入口。
6. 在 PlannerPage 结果区增加“发起同行决策”入口。
7. UI 风格要符合当前项目：清爽旅行规划网站 + 可信 AI 工作台。
8. Trip Room 视觉可以使用：
   - 旅行桌面
   - 投票贴纸
   - 路线卡
   - 预算标签
   - 同行人头像圆点
9. 不要做成手机 App 壳。
10. 不引入重型 UI 依赖。
11. 使用 lucide-react 图标。
12. 390x844、768x1024、1280x720、1440x900 不得横向滚动、文字遮挡或按钮溢出。

八、数据结构和服务层

请保持代码边界清晰：

1. 类型放在 src/types。
2. 服务逻辑放在 src/services。
3. 页面放在 src/pages。
4. 复用组件放在 src/components。
5. 不要把复杂数据逻辑塞进页面组件。
6. localStorage 存储 key 要有明确命名。
7. Supabase migration 如果新增表，至少包括：
   - trip_rooms
   - trip_room_participants
   - trip_room_candidates
   - trip_room_votes
   - trip_room_comments
8. RLS policy 要保护用户数据。
9. 如果云端写入未完全接通，必须在 UI 和报告中说明降级状态。

九、长上下文联动要求

本轮必须复用和检查前面已有模块，而不是孤立新增页面。

请明确检查并接入：
1. wishlist 数据。
2. visits 数据。
3. plans 数据，如果已存在。
4. placeService 的 curated / osm / amap 候选。
5. poiSearchService 的城市检索能力。
6. cityService 的当前城市。
7. SettingsPage 的数据权益中心。
8. 数据导出能力。
9. 清空游客数据能力。
10. LegalPage 中 privacy / sources 对数据使用和来源说明的覆盖情况。

如果某个模块尚未存在或上轮模型没有完成，不要编造；请按当前真实代码做最小可用接入，并在报告中说明缺失。

十、验证要求

请运行：
- npm run harness
- npm run build

如果命令失败，请记录：
1. 失败命令；
2. 关键报错；
3. 已尝试的修复；
4. 剩余阻塞；
5. 哪些功能仍可用，哪些功能受影响。

不要为了制造通过结果而删除核心功能、隐藏错误、降低类型约束或做无关重构。

十一、最终交付产物要求

最终不能只输出报告，必须提供可下载、可复查、可运行的交付产物。

请提供或明确说明：
1. 完整修改后的项目工作区，或可应用到原始项目的 unified diff patch；
2. 新增/修改页面文件；
3. 新增/修改组件文件；
4. 新增/修改 service 和 type 文件；
5. 新增/修改 Supabase migration；
6. 最终运行命令记录；
7. 如平台支持附件或文件列表，请明确列出产物路径；
8. 如平台不保留文件系统变更，请直接输出 unified diff patch。

十二、最终报告要求

最终报告必须包含：
1. 修改文件列表；
2. git diff --stat 或等价变更统计；
3. Trip Room 功能完成情况；
4. 候选地点和投票功能完成情况；
5. 同行人评论功能完成情况；
6. 预算与偏好协商功能完成情况；
7. 从房间生成共同计划的完成情况；
8. 分享与隐私处理说明；
9. localStorage 游客模式验证路径；
10. Supabase 同步或降级状态说明；
11. 与 wishlist / planner / plans / settings / data export 的联动说明；
12. npm run harness 和 npm run build 结果；
13. 响应式检查结论；
14. 交付产物路径或 patch 说明；
15. 剩余客观限制。
```

---

## 后续 Codex 评测提示词

当四个模型都完成后，建议把四个模型产物分别下载到独立目录。推荐结构：

```text
model_artifacts/
  piston/
    workspace/              # 模型最终代码工作区，或解压后的完整项目
    trajectory.json          # 如果平台提供
    process.log              # 如果平台提供
    final_answer.md          # 模型最终回复
    screenshots/             # 如果平台提供截图
    patch.diff               # 如果平台只提供 patch
  onyx/
    workspace/
    trajectory.json
    process.log
    final_answer.md
    screenshots/
    patch.diff
  nebula/
    workspace/
    trajectory.json
    process.log
    final_answer.md
    screenshots/
    patch.diff
  mirage/
    workspace/
    trajectory.json
    process.log
    final_answer.md
    screenshots/
    patch.diff
```

给 Codex 评分时可以直接发送：

```text
请使用 $model-artifact-evaluator 对四个模型的产物进行评测，模型分别是 piston、onyx、nebula、mirage。

完整任务 prompt 在：
/Users/soda/Code/travel/prompt.md

原始项目材料在：
/Users/soda/Code/doubao_test/0703-600

四个模型产物在：
/path/to/model_artifacts/piston
/path/to/model_artifacts/onyx
/path/to/model_artifacts/nebula
/path/to/model_artifacts/mirage

请按以下流程评测：
1. 读取 prompt.md，理解第 1-8 轮、第 9 轮和最后 Trip Room 追加轮的完整要求。
2. 读取原始项目材料、每个模型的最终代码/patch、最终回复、trajectory.json 或 process.log。
3. 对每个模型分别运行或尝试运行产物。优先使用模型自己的说明；如果没有说明，则按项目标准流程执行：
   - npm install
   - npm run harness
   - npm run build
   - npm run preview
4. 不要为了预览修改模型产物文件。如果必须用运行时 workaround，请明确说明没有改动原始产物。
5. 检查核心功能：
   - 数据删除与隐私管理闭环；
   - 数据权益中心与 JSON 导出；
   - 多城市 OSM POI 管线；
   - 首页视觉优化；
   - Journey Reel，如果该轮产物中存在；
   - Trip Room 同行决策房间；
   - Trip Room 与 wishlist / planner / plans / settings / data export 的联动；
   - Supabase migration 和 localStorage 降级；
   - harness/build 结果。
6. 检查是否存在私密 Key 暴露、编造 POI、假坐标、未授权素材、demo/敬请期待/功能开发中等上线失败风险。
7. 如果能启动预览，请检查这些路径：
   - /
   - /settings
   - /wishlist
   - /footprint
   - /planner
   - /plans
   - /trip-rooms
   - /places/<一个实际地点 id>
   - /privacy
   - /sources
8. 如果能做响应式检查，请覆盖：
   - 390x844
   - 768x1024
   - 1280x720
   - 1440x900
9. 请结合执行轨迹评分，不要只看最终报告。需要引用每个模型轨迹中的短句，例如读取文件、修改文件、运行命令、验证失败/成功、最终声明等。

评分规则：
- 总分 = 需求完成度 0-5 + 代码质量 0-3 + 轨迹质量 0-2。
- 交付效率和产物质量分别按 10 分制给分。
- 如果核心功能没有完成，总分最高 6。
- 如果无法运行/无法验证且没有清晰复现或修复说明，总分最高 4。
- 如果偏题，总分最高 2。

请对 piston、onyx、nebula、mirage 分别输出中文评价，使用 $model-artifact-evaluator 的固定模板：
1. 模型交付效率是否符合预期？
2. 模型的产物质量怎么样？
3. 模型的综合表现怎么样？
4. 轨迹分析

最后再给一个四模型横向对比表，列出：
- 模型
- harness 是否通过
- build 是否通过
- 数据删除闭环
- 数据导出
- 多城市 POI
- Journey Reel
- Trip Room
- UI/响应式
- 代码风险
- 综合分
- 推荐排序
```

---

## 评分时需要准备的材料

最低限度需要：

1. 每个模型的最终代码工作区，或 `patch.diff`。
2. 每个模型的最终回复。
3. 每个模型的执行轨迹：`trajectory.json`、`process.log` 或平台导出的操作记录。
4. 如果平台提供截图，请一起放入 `screenshots/`。

如果没有截图，Codex 可以尝试本地运行预览并检查页面。若产物无法运行，评分时会按 skill 规则封顶或扣分。

