# Homepage Trusted Route Motion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the public homepage with a truthful route-composition motion system, stronger dark-mode depth, and a compact mobile header while preserving all planning and authentication behavior.

**Architecture:** Keep routing and business behavior in `LandingPage` and `MarketingShell`. Add one presentational SVG route stage and one small once-only intersection observer hook; all motion, responsive behavior, and theme treatment live in scoped CSS. Playwright covers the user-visible contract before production code changes.

**Tech Stack:** React 19, TypeScript, React Router, Tailwind CSS, scoped CSS in `src/index.css`, Lucide React, Playwright.

## Global Constraints

- Work in the current dirty worktree because the requested homepage must integrate with the existing user/Gemini changes; do not reset, restore, delete, or broadly stage existing changes.
- Do not add animation dependencies; use CSS animations and one `IntersectionObserver` hook.
- The route stage is abstract decoration only and must never present coordinates, duration, price, distance, rating, or a verified-service state.
- Preserve `/` to `/app?destination=<query>`, empty input to `/app`, the existing `AuthForm`, and all `/app` routes.
- Use 180ms micro-interactions, 520ms reveal transitions, and at most 800ms hero choreography.
- Respect `prefers-reduced-motion: reduce`, keep content immediately interactive, and prevent horizontal overflow at 390×844.
- Do not add random recommendations, collection entry points, new marketing sections, third-party assets, or fabricated data.
- Because `src/index.css` already has user changes, do not commit or stage the implementation files automatically; verify scoped diffs and leave integration ownership with the user.

---

### Task 1: Lock the public-homepage behavior with failing browser tests

**Files:**
- Create: `tests/e2e/landing-page.spec.ts`

**Interfaces:**
- Consumes: public route `/`, planning route `/app?destination=<query>`, root `data-theme` attribute.
- Produces: Playwright contracts for `data-testid="marketing-brand"`, `marketing-login`, `marketing-start`, `route-journey-stage`, `route-journey-path`, `landing-workflow`, and `landing-reveal`.

- [ ] **Step 1: Add the planning and truthful-copy test**

```ts
test("homepage keeps planning behavior and uses truthful product copy", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("textbox", { name: "描述你的旅行想法" }).fill("北京故宫 半日游");
  await page.getByRole("button", { name: "一键规划" }).click();
  await expect(page).toHaveURL(/\/app\?destination=/);
  expect(new URL(page.url()).searchParams.get("destination")).toBe("北京故宫 半日游");

  await page.goto("/");
  await expect(page.locator("body")).not.toContainText("足迹与收藏沉淀");
  await expect(page.locator("body")).not.toContainText("永不白屏");
  await expect(page.locator("body")).not.toContainText("100% 零 Key 暴露");
});
```

- [ ] **Step 2: Add motion semantics and reduced-motion tests**

```ts
test("route choreography is decorative and has a reduced-motion fallback", async ({ page }) => {
  await page.goto("/");
  const stage = page.getByTestId("route-journey-stage");
  await expect(stage).toHaveAttribute("aria-hidden", "true");
  await expect(stage).toHaveCSS("pointer-events", "none");
  await expect(page.getByTestId("route-journey-path")).not.toHaveCSS("animation-name", "none");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(stage).toBeVisible();
  await expect(page.getByTestId("route-journey-path")).toHaveCSS("animation-name", "none");
  await expect(page.locator("[data-testid=landing-reveal]").first()).toHaveCSS("opacity", "1");
});
```

- [ ] **Step 3: Add mobile-header and dark-homepage tests**

```ts
test("mobile header remains compact without overlap or overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const brand = page.getByTestId("marketing-brand");
  const start = page.getByTestId("marketing-start");
  const login = page.getByTestId("marketing-login");
  const [brandBox, startBox, loginBox] = await Promise.all([brand.boundingBox(), start.boundingBox(), login.boundingBox()]);
  expect(brandBox).not.toBeNull();
  expect(startBox).not.toBeNull();
  expect(loginBox).not.toBeNull();
  expect(brandBox!.x + brandBox!.width).toBeLessThanOrEqual(startBox!.x);
  expect(startBox!.x + startBox!.width).toBeLessThanOrEqual(loginBox!.x);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.evaluate(() => localStorage.setItem("qunawan.theme", "night"));
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
  await expect(page.locator(".marketing-shell")).toHaveCSS("color", "rgb(235, 247, 241)");
});
```

- [ ] **Step 4: Run the new suite and verify RED**

Run: `npx playwright test tests/e2e/landing-page.spec.ts`

Expected: the planning query assertion passes, while the copy, route-stage selector, compact-header selector, or motion assertions fail because the new homepage contract is not implemented.

---

### Task 2: Implement the route stage and once-only reveal behavior

**Files:**
- Create: `src/components/marketing/RouteJourneyStage.tsx`
- Create: `src/hooks/useInViewReveal.ts`
- Modify: `src/pages/LandingPage.tsx`

**Interfaces:**
- Produces: `RouteJourneyStage(): JSX.Element`; `useInViewReveal<T extends HTMLElement>(): { ref: RefObject<T | null>; isVisible: boolean }`.
- Consumes: no API data, no timers, and no application service.

- [ ] **Step 1: Implement the once-only reveal hook**

```ts
import { useEffect, useRef, useState } from "react";

export function useInViewReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || !("IntersectionObserver" in window)) {
      setIsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setIsVisible(true);
      observer.disconnect();
    }, { threshold: 0.16 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return { ref, isVisible };
}
```

- [ ] **Step 2: Build the decorative route-stage component**

The component must render one responsive SVG with a `route-journey-path` test id, three abstract nodes, and two text cards labelled only with process language such as “地点已核验” and “行程可执行”. The outer element must use `data-testid="route-journey-stage"`, `aria-hidden="true"`, and the `route-journey-stage` class. It must not contain real place names or travel facts.

- [ ] **Step 3: Integrate staged hero and section reveals**

Update `LandingPage` to:

- give the input `aria-label="描述你的旅行想法"`;
- wrap the hero in `landing-hero` and render `RouteJourneyStage` behind the content;
- add `data-testid="landing-reveal"` and explicit delay classes to hero content;
- use `useInViewReveal` for workflow, capabilities, trust, and bottom CTA sections;
- add `data-testid="landing-workflow"` to the five-step flow;
- keep every existing click target and destination route;
- replace collection and absolute-claim copy with the truthful wording approved in the spec.

- [ ] **Step 4: Add minimal structural CSS and verify GREEN for route semantics**

Add scoped `.landing-*`, `.route-journey-*`, and `.is-visible` rules so the stage is visible, decorative, and non-interactive. Run:

`npx playwright test tests/e2e/landing-page.spec.ts --grep "route choreography|truthful product copy"`

Expected: 2 tests pass.

---

### Task 3: Finish responsive navigation, light/night styling, and motion polish

**Files:**
- Modify: `src/components/layout/MarketingShell.tsx`
- Modify: `src/index.css`
- Modify: `tests/e2e/landing-page.spec.ts` only if a selector must be corrected to match an accessible user-facing contract.

**Interfaces:**
- Consumes: existing CSS RGB variables and root `data-theme`.
- Produces: stable mobile controls and reduced-motion CSS behavior.

- [ ] **Step 1: Make the mobile header contract explicit**

Update `MarketingShell` to:

- add `marketing-shell`, `marketing-header`, and `marketing-header-inner` classes;
- add test ids for brand, start, and login/user controls;
- keep “进入控制台” on `sm` and above, shorten the small-screen visible label to “规划”;
- render login as an icon-only 44×44 button below `sm` while retaining `aria-label="登录 / 注册"`;
- keep the full login label and authenticated email at wider breakpoints;
- replace the auth modal copy “收藏” with “行程”.

- [ ] **Step 2: Add scoped responsive and theme styles**

Implement:

- hero route draw and node/card entrance keyframes;
- 180ms focus/hover, 520ms reveal, and maximum 800ms hero delay;
- desktop horizontal workflow connection and mobile vertical connection;
- three distinct night surfaces using existing `--ground-*`, `--surface-*`, `--ink-*`, and `--line-*` variables;
- mobile stage simplification and no decoration beyond viewport bounds;
- `@media (prefers-reduced-motion: reduce)` overrides that set final opacity/transform and `animation: none !important` on route and landing motion classes.

- [ ] **Step 3: Run the homepage suite and verify GREEN**

Run: `npx playwright test tests/e2e/landing-page.spec.ts`

Expected: all homepage tests pass with no console error.

- [ ] **Step 4: Run focused theme and navigation regressions**

Run: `npx playwright test tests/e2e/theme.spec.ts tests/e2e/agent-console.spec.ts`

Expected: existing dark-theme and console behavior remain green.

- [ ] **Step 5: Run complete automated verification**

Run in order:

```bash
npm test
npm run test:e2e
npm run harness
npm run build
npm run verify:live
npm audit --audit-level=high
git diff --check
```

Expected: tests/harness/build exit 0; live verification reports the actual external-service state; audit has no high/critical findings; diff check has no whitespace errors.

- [ ] **Step 6: Perform browser visual QA**

Capture and inspect `/` in day and night themes at 390×844, 768×1024, 1280×720, and 1440×900. Check the browser console, interaction states, header overlap, horizontal overflow, animation restraint, and route-stage truthfulness. Then smoke-check `/app`, `/app/explore`, `/app/trips`, and `/app/settings` without changing those pages.
