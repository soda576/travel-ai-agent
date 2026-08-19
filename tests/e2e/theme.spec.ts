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

const parseRgb = (value: string): [number, number, number] => {
  const match = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!match) return [0, 0, 0];
  return [Number(match[1]), Number(match[2]), Number(match[3])];
};

const luminance = (rgb: [number, number, number]) => {
  const channel = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
};

const contrastRatio = (foreground: string, background: string) => {
  const l1 = luminance(parseRgb(foreground));
  const l2 = luminance(parseRgb(background));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
};

test("dark settings navigation distinguishes the active item and stays readable", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
  await page.goto("/app/settings");
  await page.getByRole("button", { name: "黑夜" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "night");

  const nav = page.getByRole("navigation", { name: "设置导航" });
  const active = nav.getByRole("button", { name: "通用设置" });
  const panel = page.locator(".settings-nav");

  // The active item must be visually distinguishable from the panel surface.
  const activeBackground = await active.evaluate((element) => getComputedStyle(element).backgroundColor);
  const panelBackground = await panel.evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(activeBackground).not.toBe(panelBackground);

  // Inactive items must reach WCAG AA contrast against the panel surface.
  const inactive = nav.getByRole("button", { name: "服务状态" });
  const colors = await inactive.evaluate((element) => {
    const style = getComputedStyle(element);
    return { foreground: style.color, background: style.backgroundColor };
  });
  const ratio = contrastRatio(colors.foreground, colors.background);
  expect(ratio).toBeGreaterThanOrEqual(4.5);

  await page.getByRole("button", { name: "白天" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
});
