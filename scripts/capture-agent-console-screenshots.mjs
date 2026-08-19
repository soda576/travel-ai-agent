import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { spawn } from "node:child_process";

const baseURL = "http://127.0.0.1:4173";
const outputDir = process.env.AGENT_CONSOLE_SCREENSHOT_DIR ?? "docs/acceptance/screenshots/agent-console";
mkdirSync(outputDir, { recursive: true });

const waitForServer = async () => {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(baseURL);
      if (response.ok) return;
    } catch {
      // Keep polling while the preview server starts.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("Preview server did not become ready at http://127.0.0.1:4173");
};

let server;
let ownsServer = false;
try {
  try {
    const response = await fetch(baseURL);
    if (!response.ok) throw new Error("preview unavailable");
  } catch {
    server = spawn("npm", ["run", "preview", "--", "--port", "4173"], { stdio: "ignore" });
    ownsServer = true;
    await waitForServer();
  }

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.addInitScript(() => window.localStorage.clear());
    await page.route("**/travel-agent**", async (route) => {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ error: "production endpoint not deployed in local preview" }),
      });
    });
    await page.route("**/functions/v1/places-search**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          curated: [],
          pois: [{
            id: "amap-screenshot-origin",
            name: "北京站",
            address: "北京市东城区北京站",
            location: "116.427,39.904",
            type: "交通设施",
          }],
        }),
      });
    });
    await page.route("https://webapi.amap.com/**", async (route) => route.abort());

    await page.goto(`${baseURL}/app`, { waitUntil: "domcontentloaded" });
    const composer = page.locator("textarea");
    await composer.fill("我想去南锣鼓巷");
    await composer.press("Enter");
    await page.getByTestId("agent-option-twoToThree").click();
    const date = await page.evaluate(() => {
      const next = new Date();
      next.setDate(next.getDate() + 2);
      return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
    });
    await page.getByTestId(`agent-date-${date}`).click();
    await page.getByRole("button", { name: "确认日期" }).click();
    await page.getByRole("button", { name: "北京站", exact: true }).click();
    await page.getByRole("button", { name: "选择出发地 北京站" }).click();
    await page.getByTestId("agent-option-transit").click();
    await page.getByRole("button", { name: "确认并生成攻略" }).click();
    const guide = page.getByTestId("detailed-guide-card");
    await guide.waitFor({ state: "visible", timeout: 15000 });
    await guide.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${outputDir}/home-1440x900.png`, fullPage: false });

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.screenshot({ path: `${outputDir}/console-1280x720.png`, fullPage: false });

    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto(`${baseURL}/app/explore`, { waitUntil: "domcontentloaded" });
    await page.getByTestId("explore-map-workbench").waitFor({ state: "visible", timeout: 15000 });
    await page.screenshot({ path: `${outputDir}/explore-768x1024.png`, fullPage: false });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${baseURL}/app`, { waitUntil: "domcontentloaded" });
    await page.locator("textarea").waitFor({ state: "visible", timeout: 15000 });
    await page.screenshot({ path: `${outputDir}/console-390x844.png`, fullPage: false });
  } finally {
    await browser.close();
  }
} finally {
  if (ownsServer && server) server.kill("SIGTERM");
}
