# Ark35 Travel Task B Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Strengthen the public Travel Agent Demo into a realistic 225+ long-horizon task prompt while preserving implementation freedom and package isolation.

**Architecture:** Keep the historical React/Vite baseline unchanged. Normalize the public folder name, expand only the observable product and acceptance contract in `AGENTS.md`, keep `README.md` operational, and verify the package independently without adding reference implementation details.

**Tech Stack:** Markdown, React 19, TypeScript, Vite, npm, existing harness.

## Global Constraints

- Public task requirements describe behavior and failure boundaries, not source files, functions, internal architecture, scoring weights, or private expected outputs.
- The task remains a conversational travel Agent task; visual requirements are subordinate to the end-to-end planning workflow.
- No real API key, private evaluator material, `.git`, `.DS_Store`, `node_modules`, or `dist` may appear in the public package.
- Do not stage or modify unrelated `public/assets/`.

---

### Task 1: Normalize the public package directory

**Files:**
- Rename: `demo提交文件/` to `demo-提交文件/`

**Interfaces:**
- Consumes: the user-moved historical public package.
- Produces: one unambiguous public upload root named `demo-提交文件`.

- [ ] **Step 1: Confirm the source and destination state**

Run:

```bash
test -d 'demo提交文件'
test ! -e 'demo-提交文件'
```

Expected: both commands exit `0`.

- [ ] **Step 2: Rename the directory without changing contents**

Run:

```bash
mv 'demo提交文件' 'demo-提交文件'
```

Expected: `demo-提交文件/AGENTS.md` and `demo-提交文件/package.json` exist.

- [ ] **Step 3: Compare the package inventory with the tracked baseline**

Run:

```bash
find 'demo-提交文件' -type f | wc -l
du -sh 'demo-提交文件'
```

Expected: 95 files and approximately 15 MB before dependency installation.

### Task 2: Strengthen the public Agent contract

**Files:**
- Modify: `demo-提交文件/AGENTS.md`
- Modify: `demo-提交文件/README.md`

**Interfaces:**
- Consumes: the approved Ark35 design in `docs/superpowers/specs/2026-07-21-ark35-travel-task-b-design.md`.
- Produces: a concise public prompt with observable UI, conversation, truth, degradation, regression, and verification requirements.

- [ ] **Step 1: Replace `AGENTS.md` with the approved public contract**

The document must retain the required harness markers `Production Ready`, `Harness Pass`, `Launchable`, and `失败判定`. It must state:

- Simple homepage with weather/trip previews and one primary “开始旅程” action.
- Top-right login/register modal.
- Website workspace with sidebar, central chat, progressive result area, and a minimal dice action.
- Direct, vague, imported-guide, and random planning in one conversation.
- Context-aware follow-ups, persistence, Beijing POI truth, source labeling, and independent provider fallback.
- Preservation of place detail, wishlist, footprint, and responsive behavior.
- Required test, harness, build, and audit commands.

It must not name a required Router/Planner/Executor architecture, exact code files, functions, patch order, private cases, or scoring rules.

- [ ] **Step 2: Update `README.md`**

Keep only:

- Demo purpose and link to `AGENTS.md`.
- `npm install` and `npm run dev` startup commands.
- Existing baseline verification commands.
- A note that the model must add `npm run test` and no real key is included.

- [ ] **Step 3: Check prompt length and forbidden leakage**

Run:

```bash
wc -l 'demo-提交文件/AGENTS.md' 'demo-提交文件/README.md'
rg -n "acceptance-checklist|reference-behavior|test-cases|source-manifest|Router|Planner|Executor" 'demo-提交文件/AGENTS.md' 'demo-提交文件/README.md'
```

Expected: the public instructions remain concise; the leakage scan prints nothing.

### Task 3: Independently verify and commit the package

**Files:**
- Verify: `demo-提交文件/`
- Commit: renamed public package, updated public docs, and this implementation plan.

**Interfaces:**
- Consumes: the normalized public package and its lockfile.
- Produces: a clean, reproducible upload directory and one scoped Git commit.

- [ ] **Step 1: Install dependencies inside the package**

Run:

```bash
cd 'demo-提交文件'
npm ci --cache /private/tmp/ark35-travel-npm-cache
npm ls --depth=0
```

Expected: clean dependency install and dependency tree, exit `0`.

- [ ] **Step 2: Run baseline gates**

Run:

```bash
npm run harness
npm run build
npm audit --audit-level=high --cache /private/tmp/ark35-travel-npm-cache
```

Expected: harness reports the Beijing data counts, build exits `0`, and audit reports no high or critical vulnerability.

- [ ] **Step 3: Scan public/private boundary and secrets**

Run from the repository root:

```bash
find 'demo-提交文件' -type f \( -iname '*acceptance*' -o -iname '*reference*' -o -iname '*test-case*' -o -iname '*solution*' -o -iname '*rubric*' \)
rg -n --hidden -g '!package-lock.json' "(sk-[A-Za-z0-9_-]{16,}|tvly-[A-Za-z0-9_-]{16,})" 'demo-提交文件'
rg -n --hidden -g '!package-lock.json' -g '!.env*.example' "(TAVILY_API_KEY|DEEPSEEK_API_KEY|OPENAI_API_KEY|AMAP_WEB_SERVICE_KEY|SUPABASE_SERVICE_ROLE_KEY)=[^[:space:]#]+" 'demo-提交文件'
```

Expected: all scans print nothing.

- [ ] **Step 4: Remove only generated artifacts and recheck package hygiene**

Remove `demo-提交文件/node_modules/` and `demo-提交文件/dist/`, then run:

```bash
find 'demo-提交文件' \( -name '.git' -o -name '.DS_Store' -o -name '__MACOSX' -o -name 'node_modules' -o -name 'dist' \)
git diff --check
```

Expected: both commands print nothing.

- [ ] **Step 5: Stage only scoped changes and commit**

Stage the old public-directory deletion, new `demo-提交文件/` directory, and this plan. Confirm `public/assets/` and `model-evaluation-private/` are not staged. Commit with:

```bash
git commit -m "docs: strengthen ark35 travel evaluation task"
```

Expected: Git detects the historical package as a rename with limited content changes.
