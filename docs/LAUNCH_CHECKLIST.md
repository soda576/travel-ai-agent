# 「去哪玩？」生产上线清单

## 1. Supabase

- 创建 Supabase 项目。
- 配置邮箱登录域名和回调地址。
- 执行 `supabase/migrations`。
- 计划会话和反馈闭环需要执行 `supabase/migrations/202607060001_plan_feedback.sql`，创建 `plan_sessions` 和 `feedback_items`。
- 导入 `supabase/seeds/beijing_core.sql`。
- 创建/确认 Storage bucket `visit-photos`。
- 配置生产环境变量：
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
  - `VITE_API_BASE_URL`
  - `VITE_INSPIRATION_SEARCH_ENDPOINT`
  - `VITE_LLM_PROVIDER`

## 2. 高德地图

- 申请高德 Web 服务 Key。
- 不要把高德 Key 放进 Vite 前端环境变量。
- 在 Supabase Edge Function 中设置：

```bash
supabase secrets set AMAP_WEB_SERVICE_KEY=<your-amap-key>
supabase secrets set LLM_PROVIDER=deepseek
supabase secrets set DEEPSEEK_API_KEY=<your-deepseek-key>
```

- 部署：

```bash
supabase functions deploy amap-proxy
supabase functions deploy places-search
supabase functions deploy llm-proxy
supabase functions deploy inspiration-search
```

## 2.1 自检

上线前执行：

```bash
npm run harness
npm run build
npm audit --audit-level=high
```

检查项包括：

- 首页入口为当前功能工作台，不再依赖旧营销首页。
- 侧边栏、首页输入框、随机推荐、足迹、收藏、设置等核心页面存在。
- 北京精选地点、OSM 候选和完整 POI 索引满足数量门槛。
- 服务健康、计划会话、反馈、合规页面和降级能力仍保留。

## 3. 内容数据

- 北京地点库上线前至少扩到 80 个高质量地点。
- 每个地点复核：坐标、地址、营业时间、预约、价格、适合天气、附近第二站。
- 图片必须来自自有拍摄、授权素材、用户上传，或可商用来源。
- 小红书/公众号只保存摘要和来源链接，不搬运原文和未授权图片。

## 4. 大模型

- 默认 provider：DeepSeek。
- API Key 只放 Supabase Function secrets，不放前端。
- `llm-proxy` 输出必须通过 JSON schema 和地点白名单校验。
- 生成失败时前端使用规则攻略，不中断用户流程。

## 5. 合规页面

- 隐私政策。
- 用户协议。
- 内容来源声明。
- 联系方式/反馈入口。
- 图片与外部内容版权说明。

## 6. 发布前验证

- `npm run build`
- `npm audit`
- 新用户注册、登录、退出。
- 收藏想去、标记去过、上传照片、刷新后仍存在。
- 高德天气、地理编码、路线、附近搜索可用。
- DeepSeek/OpenAI-compatible 攻略生成可用；未配置时有降级提示。
- API 失败时页面有降级提示。
- 手机端：首页、随机推荐、攻略生成、足迹页无明显遮挡。
