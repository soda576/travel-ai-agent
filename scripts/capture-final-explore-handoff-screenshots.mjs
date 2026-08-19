import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const baseURL = "http://127.0.0.1:4173";
const outputDir = "docs/acceptance/screenshots/final-explore-handoff-2026-08-13";
mkdirSync(outputDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  await page.addInitScript(() => window.localStorage.clear());

  for (const { width, height, route, filename } of [
    { width: 1440, height: 900, route: "/app/explore", filename: "explore-1440x900.png" },
    { width: 1280, height: 720, route: "/app/explore", filename: "explore-1280x720.png" },
    { width: 768, height: 1024, route: "/app/explore", filename: "footprint-768x1024.png" },
    { width: 390, height: 844, route: "/app", filename: "console-390x844.png" },
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(`${baseURL}${route}`, { waitUntil: "domcontentloaded" });
    if (filename === "footprint-768x1024.png") {
      await page.getByRole("button", { name: "我的足迹" }).click();
      await page.locator(".footprint-calendar").scrollIntoViewIfNeeded();
    }
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${outputDir}/${filename}`, fullPage: false });
  }
} finally {
  await browser.close();
}
