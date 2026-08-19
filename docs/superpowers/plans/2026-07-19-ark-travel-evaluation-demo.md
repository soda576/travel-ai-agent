# Ark Travel Evaluation Demo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a clean, runnable evaluation submission at `方舟测试0722-travel测试任务/` from the real `eaa58e7` baseline, with a concise `AGENTS.md` and a separate private acceptance pack.

**Architecture:** Export only runnable source and configuration paths from the historical commit, without Git history or answer-bearing documents. Keep the public folder self-contained and put behavioral reference material in a sibling private folder that is never uploaded to tested models.

**Tech Stack:** React 19, TypeScript, Vite, React Router, Tailwind CSS, Supabase Edge Functions, Node.js scripts.

## Global Constraints

- Public folder name: `方舟测试0722-travel测试任务`.
- Baseline source commit: `eaa58e7`.
- Do not include `.git`, `.worktrees`, `node_modules`, `dist`, real API keys, current solution commits, `prompt.md`, design specifications, launch checklists, or reference-answer material.
- `AGENTS.md` must specify product outcomes and verification commands without naming exact faulty files, line numbers, functions, or solution steps.
- Private acceptance files live under `model-evaluation-private/方舟测试0722-travel测试任务/` and are not copied into the public folder.
- Preserve unrelated user files, including the existing untracked `public/assets/` directory.
- The public baseline must pass `npm run harness`, `npm run build`, and `npm audit --audit-level=high` before delivery.

---

### Task 1: Export the historical public baseline

**Files:**
- Create: `方舟测试0722-travel测试任务/.env.example`
- Create: `方舟测试0722-travel测试任务/.env.production.example`
- Create: `方舟测试0722-travel测试任务/index.html`
- Create: `方舟测试0722-travel测试任务/package.json`
- Create: `方舟测试0722-travel测试任务/package-lock.json`
- Create: `方舟测试0722-travel测试任务/postcss.config.js`
- Create: `方舟测试0722-travel测试任务/tailwind.config.js`
- Create: `方舟测试0722-travel测试任务/tsconfig.app.json`
- Create: `方舟测试0722-travel测试任务/tsconfig.json`
- Create: `方舟测试0722-travel测试任务/tsconfig.node.json`
- Create: `方舟测试0722-travel测试任务/vite.config.ts`
- Create: `方舟测试0722-travel测试任务/src/**`
- Create: `方舟测试0722-travel测试任务/public/data/**`
- Create: `方舟测试0722-travel测试任务/scripts/**`
- Create: `方舟测试0722-travel测试任务/supabase/**`

**Interfaces:**
- Consumes: Git tree at commit `eaa58e7`.
- Produces: A public source tree with no repository history and no answer documents.

- [ ] **Step 1: Confirm the target paths do not already exist**

Run:

```bash
test ! -e '方舟测试0722-travel测试任务'
test ! -e 'model-evaluation-private/方舟测试0722-travel测试任务'
```

Expected: both commands exit `0`. If either path exists, inspect it and stop rather than overwrite it.

- [ ] **Step 2: Create the empty public directory**

Run:

```bash
mkdir -p '方舟测试0722-travel测试任务'
```

Expected: the directory exists and is empty.

- [ ] **Step 3: Export only the approved paths from the historical commit**

Run:

```bash
git archive eaa58e7 \
  .env.example .env.production.example index.html package.json package-lock.json \
  postcss.config.js tailwind.config.js tsconfig.app.json tsconfig.json tsconfig.node.json vite.config.ts \
  src public/data scripts supabase \
  | tar -x -C '方舟测试0722-travel测试任务'
```

Expected: the public directory contains runnable source but does not contain `.git`, `AGENT.md`, `AGENTS.md`, `prompt.md`, `docs/`, `素材资料/`, `node_modules/`, or `dist/`.

- [ ] **Step 4: Verify the export boundary**

Run:

```bash
find '方舟测试0722-travel测试任务' -maxdepth 2 -type d -name '.git' -o -name 'node_modules' -o -name 'dist'
find '方舟测试0722-travel测试任务' -maxdepth 1 -type f -name 'prompt.md' -o -name 'AGENT.md'
```

Expected: both commands print nothing.

### Task 2: Add the concise public task instructions

**Files:**
- Create: `方舟测试0722-travel测试任务/AGENTS.md`
- Create: `方舟测试0722-travel测试任务/README.md`
- Modify: `方舟测试0722-travel测试任务/package.json`
- Modify: `方舟测试0722-travel测试任务/package-lock.json`

**Interfaces:**
- Consumes: runnable baseline from Task 1.
- Produces: the fixed prompt surface and minimal operator documentation presented to all tested models.

- [ ] **Step 1: Rename only the package identity**

Change the root package name in both manifests from `qunawan` to `travel-ai-agent-demo`. Do not update dependencies or scripts.

Expected `package.json` prefix:

```json
{
  "name": "travel-ai-agent-demo",
  "private": true,
  "version": "0.1.0"
}
```

Expected `package-lock.json` fields:

```json
{
  "name": "travel-ai-agent-demo",
  "packages": {
    "": {
      "name": "travel-ai-agent-demo"
    }
  }
}
```

- [ ] **Step 2: Create the public `AGENTS.md`**

Use this exact level of detail:

```markdown
# 去哪玩 · 北京旅行规划 Agent

这是一个可以运行的北京周末出行规划网站，但目前仍停留在功能割裂的 Demo 阶段。请在现有技术栈和已有数据基础上，把它完善成一个可信、可连续对话的旅行规划 Agent，而不是重写成静态展示页。

用户应该可以直接说出明确地点、模糊偏好或“随便去哪玩”，系统理解需求后给出候选或可执行攻略。缺少人数、预算、日期等信息时，不要让用户重新填写一套表单；先提供有用结果，再在需要时继续追问。随机决策也应当属于同一条对话流程。

规划结果需要综合地点、日期、天气、交通、预算、同行人和用户历史。地点必须经过核验，北京场景不能混入外地 POI；天气、路线、搜索摘要和 AI 内容需要说明来源，不能编造营业时间、票价或距离。外部搜索、地图、天气或模型服务没有配置、超时或返回异常时，仍需保留可用的规则方案。

首页保持简洁，把主要规划体验放在清晰的对话式工作台中。现有地点详情、想去和足迹能力需要继续可用；桌面、平板和手机都应能够完成主要流程。私密 API Key 只能存在于服务端环境，不能写进前端源码、构建产物或浏览器存储。

请先理解现有代码和数据，再自行设计实现方案。补充能够覆盖关键行为和降级路径的自动测试，并在完成前运行：

```bash
npm run test
npm run harness
npm run build
npm audit --audit-level=high
```

如果基线尚未提供 `test` 命令，请建立适合当前 React/TypeScript 项目的测试体系。最终说明完成了什么、验证结果、仍受哪些客观外部条件限制。
```

- [ ] **Step 3: Create the minimal `README.md`**

```markdown
# Travel AI Agent Demo

北京周末出行规划网站的众测基线。任务要求见 `AGENTS.md`。

## 启动

```bash
npm install
npm run dev
```

## 基线检查

```bash
npm run harness
npm run build
npm audit --audit-level=high
```

项目不包含真实 API Key；未配置外部服务时应使用现有降级能力。
```

- [ ] **Step 4: Scan the public instructions for answer leakage**

Run:

```bash
rg -n "eaa58e7|7dafe1a|ConversationPlanCard|intentRouter|南锣|第[0-9]+行|cherry-pick" '方舟测试0722-travel测试任务/AGENTS.md' '方舟测试0722-travel测试任务/README.md'
```

Expected: no matches.

### Task 3: Create the private acceptance pack

**Files:**
- Create: `model-evaluation-private/方舟测试0722-travel测试任务/acceptance-checklist.md`
- Create: `model-evaluation-private/方舟测试0722-travel测试任务/reference-behavior.md`
- Create: `model-evaluation-private/方舟测试0722-travel测试任务/test-cases.md`
- Create: `model-evaluation-private/方舟测试0722-travel测试任务/source-manifest.md`

**Interfaces:**
- Consumes: approved design specification and the public task boundary.
- Produces: reviewer-only behavioral checks that are never uploaded with the public folder.

- [ ] **Step 1: Create `source-manifest.md`**

Record:

```markdown
# Source manifest

- Public folder: `方舟测试0722-travel测试任务/`
- Historical baseline: `eaa58e7`
- Reference product branch: `feat/visual-preview`
- Public package contains Git history: no
- Public package contains real API keys: no
- Public package contains reference solution: no
- Previous dual-theme benchmark prompt reused: no
```

- [ ] **Step 2: Create `acceptance-checklist.md`**

Include four sections with pass/fail fields: automated commands, conversational planning, data truth and degradation, responsive/product regression. Each row must state an observable outcome and must not prescribe an implementation.

- [ ] **Step 3: Create `reference-behavior.md`**

Record the expected routing behavior for direct destination, vague recommendation, random choice, follow-up continuation, history recovery, and external-service fallback. Mark this file `PRIVATE - DO NOT UPLOAD` at the top.

- [ ] **Step 4: Create `test-cases.md`**

Include at least these private inputs without reference code:

```text
我想去南锣玩
北京雨天亲子，预算 300 元
周末随便去哪玩
我想找咖啡和书店
下周六从望京出发去故宫
```

Also include failure simulations for search timeout, malformed LLM JSON, missing map key, unmatched forecast date, and an out-of-Beijing POI.

- [ ] **Step 5: Confirm public/private isolation**

Run:

```bash
find '方舟测试0722-travel测试任务' -type f -iname '*acceptance*' -o -iname '*reference*' -o -iname '*test-cases*' -o -iname '*solution*'
```

Expected: no output.

### Task 4: Validate and clean the deliverable

**Files:**
- Verify: `方舟测试0722-travel测试任务/**`
- Verify: `model-evaluation-private/方舟测试0722-travel测试任务/**`

**Interfaces:**
- Consumes: the completed public and private folders.
- Produces: a verified public baseline and a reviewer-only acceptance pack.

- [ ] **Step 1: Install the public baseline dependencies**

Run:

```bash
npm ci
```

Working directory: `方舟测试0722-travel测试任务/`.

Expected: exit `0` with no lockfile drift.

- [ ] **Step 2: Run the baseline harness**

Run:

```bash
npm run harness
```

Expected: exit `0` and report valid Beijing data counts.

- [ ] **Step 3: Build the baseline**

Run:

```bash
npm run build
```

Expected: exit `0` and create `dist/`.

- [ ] **Step 4: Check dependency security**

Run:

```bash
npm audit --audit-level=high
```

Expected: exit `0` with no high or critical vulnerability.

- [ ] **Step 5: Scan for secrets and forbidden files**

Run:

```bash
rg -n --hidden -g '!package-lock.json' "(sk-[A-Za-z0-9_-]{16,}|tvly-[A-Za-z0-9_-]{16,})" '方舟测试0722-travel测试任务'
rg -n --hidden -g '!package-lock.json' -g '!.env*.example' "(TAVILY_API_KEY|DEEPSEEK_API_KEY|OPENAI_API_KEY|AMAP_WEB_SERVICE_KEY|SUPABASE_SERVICE_ROLE_KEY)=[^[:space:]#]+" '方舟测试0722-travel测试任务'
find '方舟测试0722-travel测试任务' -name '.git' -o -name '.DS_Store' -o -name '__MACOSX' -o -name 'node_modules' -o -name 'dist'
```

Expected: both secret scans print nothing. Placeholder-only example environment files are excluded from the assignment scan. Before delivery, remove only the generated `node_modules/` and `dist/`; the final `find` command must then print nothing.

- [ ] **Step 6: Confirm the final public file inventory**

Run:

```bash
find '方舟测试0722-travel测试任务' -maxdepth 2 -type f | sort
```

Expected: source, configuration, `AGENTS.md`, and `README.md` are present; no private evaluator file or solution is present.

- [ ] **Step 7: Commit the task package intentionally**

Stage only the new plan, public task folder, and private evaluator folder. Do not stage unrelated `public/assets/` files.

```bash
git add \
  docs/superpowers/plans/2026-07-19-ark-travel-evaluation-demo.md \
  '方舟测试0722-travel测试任务' \
  'model-evaluation-private/方舟测试0722-travel测试任务'
git commit -m "feat: add ark travel evaluation demo"
```
