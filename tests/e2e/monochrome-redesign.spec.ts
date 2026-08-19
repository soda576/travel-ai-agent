import { expect, test, type Page } from "@playwright/test";

/**
 * Monochrome redesign contract (2026-08-15).
 *
 * These assertions define the new visual system and were written RED in Task 1,
 * before any implementation. They cover:
 *   - light/dark `--qn-*` tokens and theme persistence
 *   - desktop sidebar expand/collapse geometry (~280px / ~72px)
 *   - conversation history on the LEFT, integrated with the workspace sidebar
 *   - no legacy blue-green brand gradient on the landing mark
 *   - no legacy pale-blue canvas on workspace pages
 *   - settings internal navigation
 *   - no horizontal overflow on 390 / 768 / 1280 / 1440
 */

const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
];

const cleanState = async (page: Page) => {
  await page.addInitScript(() => {
    if (window.sessionStorage.getItem("monochrome-e2e-clean")) return;
    window.localStorage.clear();
    window.sessionStorage.setItem("monochrome-e2e-clean", "1");
  });
};

const noHorizontalOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test("light and dark themes define the full monochrome token set and persist", async ({ page }) => {
  await cleanState(page);
  await page.goto("/app/settings");

  const tokens = async () =>
    page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      const pick = (name: string) => style.getPropertyValue(name).trim();
      return {
        canvas: pick("--qn-canvas"),
        sidebar: pick("--qn-sidebar"),
        surface: pick("--qn-surface"),
        ink: pick("--qn-ink"),
        line: pick("--qn-line"),
        focus: pick("--qn-focus"),
      };
    });

  await page.getByRole("button", { name: "白天" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
  const light = await tokens();
  expect(light.canvas).not.toBe("");
  expect(light.ink).not.toBe("");
  expect(light.focus).not.toBe("");
  // Light canvas must be a warm off-white, not the legacy pale blue.
  expect(light.canvas).not.toBe("#F5FBFF");

  await page.getByRole("button", { name: "黑夜" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
  const dark = await tokens();
  expect(dark.canvas).not.toBe("");
  expect(dark.canvas).not.toBe(light.canvas);
  expect(dark.ink).not.toBe(light.ink);

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
});

test("desktop workspace sidebar expands to ~280px and collapses to ~72px", async ({ page }) => {
  await cleanState(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/app");

  const sidebar = page.locator("aside").first();
  await expect(sidebar).toBeVisible();

  // Expanded: ~280px.
  await expect(page.getByRole("button", { name: "折叠侧边栏" })).toBeVisible();
  const expandedBox = await sidebar.boundingBox();
  expect(expandedBox?.width ?? 0).toBeGreaterThanOrEqual(260);
  expect(expandedBox?.width ?? 0).toBeLessThanOrEqual(300);

  // Collapsed: ~72px.
  await page.getByRole("button", { name: "折叠侧边栏" }).click();
  await expect(page.getByRole("button", { name: "展开侧边栏" })).toBeVisible();
  await expect.poll(async () => (await sidebar.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(64);
  await expect.poll(async () => (await sidebar.boundingBox())?.width ?? 0).toBeLessThanOrEqual(84);

  await page.reload();
  // Collapse state persists.
  await expect(page.getByRole("button", { name: "展开侧边栏" })).toBeVisible();
});

test("conversation history lives inside the left workspace sidebar", async ({ page }) => {
  await cleanState(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/app");

  const sidebar = page.locator("aside").first();
  const sidebarBox = await sidebar.boundingBox();
  expect(sidebarBox).not.toBeNull();
  expect(sidebarBox!.x).toBeLessThan(200);

  // The history panel (with its "新建对话" entry) must be inside the left sidebar,
  // not in a separate right-hand column.
  await expect(sidebar.getByRole("button", { name: "新建对话" })).toBeVisible();
  const historyGroup = sidebar.getByText(/历史规划|历史对话/).first();
  await expect(historyGroup).toBeVisible();

  // And the chat area must occupy the remaining width: its left edge starts
  // after the sidebar, no right-side history column remains.
  const chat = page.getByTestId("travel-chat");
  await expect(chat).toBeVisible();
  const chatBox = await chat.boundingBox();
  expect(chatBox).not.toBeNull();
  expect(chatBox!.x).toBeGreaterThanOrEqual(sidebarBox!.x + sidebarBox!.width - 4);
  expect(chatBox!.width).toBeGreaterThan(640);
});

test("landing brand mark drops the blue-green gradient", async ({ page }) => {
  await cleanState(page);
  await page.goto("/");
  const mark = page.locator(".marketing-brand-mark").first();
  await expect(mark).toBeVisible();
  const backgroundImage = await mark.evaluate((element) => getComputedStyle(element).backgroundImage);
  expect(backgroundImage).not.toContain("linear-gradient");
  const backgroundColor = await mark.evaluate((element) => getComputedStyle(element).backgroundColor);
  // Near-black or neutral surface; never the legacy bright blue.
  expect(backgroundColor).not.toBe("rgb(32, 184, 232)");
});

test("landing hero is editorial with a real planner and a right account panel", async ({ page }) => {
  await cleanState(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  // Large light-weight headline.
  const headline = page.locator(".landing-hero h1").first();
  await expect(headline).toBeVisible();
  const headlineSize = await headline.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
  expect(headlineSize).toBeGreaterThanOrEqual(48);

  // Real planning composer (input + submit) is in the hero.
  await expect(page.getByRole("textbox", { name: "目的地或出行意图" })).toBeVisible();
  await expect(page.getByLabel("开始规划")).toBeVisible();

  // Right account panel on the first screen for desktop.
  const accountPanel = page.getByTestId("landing-account-panel");
  await expect(accountPanel).toBeVisible();
  const accountBox = await accountPanel.boundingBox();
  expect(accountBox).not.toBeNull();
  expect(accountBox!.x).toBeGreaterThan(700);
  // The account panel offers auth or guest entry.
  await expect(accountPanel.getByText("登录后同步你的行程")).toBeVisible();

  // Real product workflow region exists.
  await expect(page.getByTestId("landing-workflow")).toBeVisible();
  await expect(page.getByTestId("landing-reveal").first()).toBeVisible();
});

test("workspace pages use the warm canvas, not the legacy pale-blue gradient", async ({ page }) => {
  await cleanState(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/app");
  const dashboard = page.locator(".dashboard-page");
  await expect(dashboard).toBeVisible();
  const background = await dashboard.evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(background).not.toBe("rgb(245, 251, 255)");
});

test("settings page exposes internal navigation sections", async ({ page }) => {
  await cleanState(page);
  await page.goto("/app/settings");

  const settingsNav = page.getByRole("navigation", { name: /设置|settings/i });
  await expect(settingsNav).toBeVisible();
  const items = [
    ...(await settingsNav.getByRole("link").allInnerTexts()),
    ...(await settingsNav.getByRole("button").allInnerTexts()),
  ];
  const joined = items.join(" ");
  for (const label of ["通用", "账户", "服务", "隐私"]) {
    expect(joined, `settings nav should contain "${label}"`).toContain(label);
  }
});

for (const viewport of VIEWPORTS) {
  test(`no horizontal overflow at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await cleanState(page);
    await page.setViewportSize(viewport);
    const routes = [
      "/",
      "/login",
      "/app",
      "/app/explore",
      "/app/explore?tab=inspiration",
      "/app/explore?tab=footprint",
      "/app/trips",
      "/app/settings",
      "/places/forbidden-city",
      "/privacy",
      "/terms",
      "/sources",
      "/feedback",
      "/admin/places",
    ];
    for (const route of routes) {
      await page.goto(route);
      await page.waitForLoadState("networkidle").catch(() => undefined);
      expect(
        await noHorizontalOverflow(page),
        `${route} must not overflow horizontally at ${viewport.width}x${viewport.height}`,
      ).toBe(true);
    }
  });
}

test("all icon-only workspace buttons expose accessible names", async ({ page }) => {
  await cleanState(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/app");

  // Sidebar toggle, history actions, drawer close.
  for (const name of ["折叠侧边栏", "新建对话", "重命名对话", "删除对话"]) {
    await expect(page.getByRole("button", { name, exact: true }).first()).toBeVisible();
  }
  await page.getByRole("button", { name: "折叠侧边栏" }).click();
  await expect(page.getByRole("button", { name: "展开侧边栏" })).toBeVisible();

  // No button on the agent page may be icon-only without a name.
  const unnamedButtons = await page
    .locator("button")
    .evaluateAll((buttons) => buttons.filter((button) => {
      const text = (button.textContent ?? "").trim();
      const aria = button.getAttribute("aria-label") ?? "";
      const title = button.getAttribute("title") ?? "";
      return text === "" && aria === "" && title === "";
    }).length);
  expect(unnamedButtons).toBe(0);
});

test("mobile history drawer closes on Escape and restores focus", async ({ page }) => {
  await cleanState(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/app");

  const openButton = page.getByRole("button", { name: "历史对话" });
  await openButton.click();
  const dialog = page.getByRole("dialog", { name: "历史对话" });
  await expect(dialog).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  // Focus returns to the trigger.
  await expect(openButton).toBeFocused();
});

test("mobile composer is not covered by the bottom navigation", async ({ page }) => {
  await cleanState(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/app");

  const composer = page.locator(".qn-composer");
  await expect(composer).toBeVisible();
  const composerBox = await composer.boundingBox();
  const nav = page.locator(".qn-mobile-nav");
  const navBox = await nav.boundingBox();
  expect(composerBox).not.toBeNull();
  expect(navBox).not.toBeNull();
  expect(composerBox!.y + composerBox!.height).toBeLessThanOrEqual(navBox!.y + 1);
});
