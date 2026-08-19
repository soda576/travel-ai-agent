import { expect, test, type Page } from "@playwright/test";

const clearBrowserState = async (page: Page) => {
  await page.addInitScript(() => {
    if (window.sessionStorage.getItem("landing-page-e2e-clean")) return;
    window.localStorage.clear();
    window.sessionStorage.setItem("landing-page-e2e-clean", "1");
  });
};

test("homepage keeps planning behavior and uses truthful product copy", async ({ page }) => {
  await clearBrowserState(page);
  await page.goto("/");

  // The real PlanningComposer lives in the editorial hero (search mode default).
  await page.getByRole("textbox", { name: "目的地或出行意图" }).fill("北京故宫 半日游");
  await page.getByLabel("开始规划").click();

  await expect(page).toHaveURL(/\/app\?destination=/);
  expect(new URL(page.url()).searchParams.get("destination")).toBe("北京故宫 半日游");

  await page.goto("/");
  await expect(page.locator("body")).not.toContainText("足迹与收藏沉淀");
  await expect(page.locator("body")).not.toContainText("永不白屏");
  await expect(page.locator("body")).not.toContainText("100% 零 Key 暴露");
});

test("route choreography is decorative and has a reduced-motion fallback", async ({ page }) => {
  await clearBrowserState(page);
  await page.goto("/");

  const stage = page.getByTestId("route-journey-stage");
  const routePath = page.getByTestId("route-journey-path");
  await expect(stage).toHaveAttribute("aria-hidden", "true");
  await expect(stage).toHaveCSS("pointer-events", "none");
  await expect(routePath).not.toHaveCSS("animation-name", "none");

  const workflow = page.getByTestId("landing-workflow");
  await workflow.scrollIntoViewIfNeeded();
  await expect(workflow).toHaveClass(/is-visible/);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(stage).toBeVisible();
  await expect(routePath).toHaveCSS("animation-name", "none");
  await expect(page.getByTestId("landing-reveal").first()).toHaveCSS("opacity", "1");
});

test("mobile header remains compact without overlap or overflow", async ({ page }) => {
  await clearBrowserState(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const brand = page.getByTestId("marketing-brand");
  const start = page.getByTestId("marketing-start");
  const login = page.getByTestId("marketing-login");
  const [brandBox, startBox, loginBox] = await Promise.all([
    brand.boundingBox(),
    start.boundingBox(),
    login.boundingBox(),
  ]);

  expect(brandBox).not.toBeNull();
  expect(startBox).not.toBeNull();
  expect(loginBox).not.toBeNull();
  expect(brandBox!.x + brandBox!.width).toBeLessThanOrEqual(startBox!.x);
  expect(startBox!.x + startBox!.width).toBeLessThanOrEqual(loginBox!.x);
  expect(brandBox!.height).toBeLessThanOrEqual(48);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.evaluate(() => window.localStorage.setItem("qunawan.theme", "night"));
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
  await expect(page.locator(".marketing-shell")).toHaveCSS("color", "rgb(243, 243, 241)");
  await expect(page.locator(".marketing-brand-copy > span").first()).toHaveCSS("color", "rgb(243, 243, 241)");
  // Capability icon containers are neutral in the monochrome system (night body color).
  await expect(
    page.locator(".landing-capability-card:nth-child(3) > div > div:first-child"),
  ).toHaveCSS("color", "rgb(199, 199, 194)");
});

test("tablet header keeps navigation and account actions on one line", async ({ page }) => {
  await clearBrowserState(page);
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/");

  await expect(page.locator(".marketing-header nav")).toBeHidden();
  const actionsBox = await page.locator(".marketing-actions").boundingBox();
  expect(actionsBox).not.toBeNull();
  expect(actionsBox!.x + actionsBox!.width).toBeLessThanOrEqual(
    await page.evaluate(() => window.innerWidth),
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("homepage authentication dialog has an accessible close path", async ({ page }) => {
  await clearBrowserState(page);
  await page.goto("/");

  await page.getByTestId("marketing-login").click();
  const dialog = page.getByRole("dialog", { name: "登录 / 注册 去哪玩" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "关闭登录框" }).click();
  await expect(dialog).toHaveCount(0);
});
