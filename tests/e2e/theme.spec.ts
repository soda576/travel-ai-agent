import { expect, test } from "@playwright/test";

test("night theme keeps the settings workspace readable and persists after reload", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
  await page.goto("/app/settings");

  await page.getByRole("button", { name: "黑夜" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
  await expect(page.locator(".dashboard-page")).toHaveCSS("background-color", "rgb(17, 17, 19)");
  await expect(page.locator(".settings-page-header")).toHaveCSS("background-color", "rgb(29, 29, 32)");
  await expect(page.locator(".settings-page-header h1")).toHaveCSS("color", "rgb(243, 243, 241)");
  await expect(page.locator(".theme-switch")).toHaveCSS("background-color", "rgb(29, 29, 32)");
  await page.getByRole("button", { name: "服务状态" }).click();
  await expect(page.locator(".service-health-board")).toHaveCSS("background-color", "rgb(29, 29, 32)");

  await page.goto("/app");
  await expect(page.locator(".dashboard-page")).toHaveCSS("background-color", "rgb(17, 17, 19)");
  await expect(page.locator(".qn-chat-workspace")).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/app/settings");
  await expect(page.locator(".settings-page-header")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "night");

  await page.getByRole("button", { name: "白天" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
});

test("system theme preference resolves and persists as data-theme-preference", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
  await page.goto("/app/settings");

  await page.getByRole("button", { name: "跟随系统" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme-preference", "system");
  // Resolves to day in the default light Playwright environment.
  await expect(page.locator("html")).toHaveAttribute("data-theme", "day");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme-preference", "system");

  await page.getByRole("button", { name: "白天" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
});
