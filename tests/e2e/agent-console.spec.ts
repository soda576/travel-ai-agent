import { expect, test, type Page } from "@playwright/test";

const screenshotsDir = "docs/acceptance/screenshots/agent-console";

const routeNdjson = (result: unknown) => [
  JSON.stringify({
    type: "event",
    data: {
      id: "e2e-event",
      runId: "e2e-run",
      sequence: 1,
      stage: "planning",
      label: "DeepSeek 规划",
      detail: "结构化结果已通过来源核验",
      source: "ai",
      status: "completed",
      startedAt: "2026-08-11T00:00:00.000Z",
      completedAt: "2026-08-11T00:00:01.000Z",
    },
  }),
  JSON.stringify({ type: "result", data: result }),
  "",
].join("\n");

const installCleanPage = async (page: Page) => {
  await page.addInitScript(() => {
    if (!window.sessionStorage.getItem("agent-console-e2e-clean")) {
      window.localStorage.clear();
      window.sessionStorage.setItem("agent-console-e2e-clean", "1");
    }
  });
};

const installAgentRoute = async (page: Page, mode: "ai" | "rules", delayMs = 0) => {
  const hits = { travelAgent: 0 };
  await page.route("**/*", async (route) => {
    const url = route.request().url();
    if (url.includes("/travel-agent")) {
      hits.travelAgent += 1;
      if (mode === "rules") {
        await route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "function not deployed" }) });
        return;
      }
      if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
      await route.fulfill({ status: 200, contentType: "application/x-ndjson", body: routeNdjson({
        version: "agent-turn.v2",
        kind: "clarification",
        planningState: {
          destination: "故宫博物院",
          preferences: [],
          missingFields: ["partySize", "dateRange", "origin", "transportMode"],
          confirmed: false,
          revision: 1,
        },
        question: {
          field: "partySize",
          type: "single-select",
          prompt: "这次几个人出行？",
          options: [
            { value: "solo", label: "1 人" },
            { value: "twoToThree", label: "2–3 人" },
            { value: "fourToFive", label: "4–5 人" },
            { value: "sixPlus", label: "6 人以上" },
          ],
        },
        replyMarkdown: "已识别目的地，先确认同行人数。",
        sourceAudit: [],
        provider: "deepseek",
        model: "deepseek-chat",
        generationSource: "ai",
        mapState: "unavailable",
      }) });
      return;
    }
    if (mode === "rules" && url.includes("/llm-proxy")) {
      await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "LLM unavailable in rules-path test" }) });
      return;
    }
    if (mode === "rules" && url.includes("/places-search")) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ pois: [] }) });
      return;
    }
    if (mode === "rules" && url.includes("/amap-proxy")) {
      await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "map unavailable in rules-path test" }) });
      return;
    }
    await route.continue();
  });
  return hits;
};

const installNoBrowserMap = async (page: Page) => {
  await page.route("https://webapi.amap.com/**", async (route) => route.abort());
};

test("structured clarification stays local before guide generation", async ({ page }) => {
  await installCleanPage(page);
  const fixtureHits = await installAgentRoute(page, "ai");
  await page.goto("/app");

  const composer = page.locator("textarea");
  await expect(composer).toBeVisible();
  await composer.fill("北京故宫 半日游，预算300元，想要真实路线和地图");
  await composer.press("Enter");

  await expect(page.getByTestId("agent-question-partySize")).toBeVisible({ timeout: 15000 });
  expect(fixtureHits.travelAgent).toBe(0);
  await expect(page.getByText("这次几个人出行？", { exact: true })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("故宫博物院 周末出行方案");
  await expect(page.locator("body")).not.toContainText("D·PARK");
  await expect(page.getByText("攻略生成进度")).toHaveCount(0);
  await page.screenshot({ path: `${screenshotsDir}/console-1280x720.png` });
});

test("clarification does not show a guide-generation chain while the endpoint is slow", async ({ page }) => {
  await installCleanPage(page);
  const fixtureHits = await installAgentRoute(page, "ai", 1200);
  await page.goto("/app");

  const composer = page.locator("textarea");
  await composer.fill("北京故宫 半日游");
  await composer.press("Enter");

  await expect(page.getByText("攻略生成进度")).toHaveCount(0);
  expect(fixtureHits.travelAgent).toBe(0);
  await expect(page.getByTestId("agent-question-partySize")).toBeVisible({ timeout: 15000 });
});

test("404 agent endpoint keeps progressive rules fallback and waits for confirmation", async ({ page }) => {
  await installCleanPage(page);
  const fixtureHits = await installAgentRoute(page, "rules");
  await page.goto("/app");

  const composer = page.locator("textarea");
  await expect(composer).toBeVisible();
  await composer.fill("北京故宫 半日游，预算300元，想要真实路线和地图");
  await composer.press("Enter");

  await expect(page.getByTestId("agent-question-partySize")).toBeVisible({ timeout: 15000 });
  expect(fixtureHits.travelAgent).toBe(0);
  await expect(page.locator("body")).not.toContainText("故宫博物院 周末出行方案");
  await expect(page.locator("body")).not.toContainText("D·PARK");
});

test("explore searches the requested place and reports no-key map degradation", async ({ page }) => {
  await installCleanPage(page);
  await installNoBrowserMap(page);
  await page.route("**/places-search**", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ pois: [{ id: "amap-e2e", name: "故宫入口候选", adname: "东城区", address: "故宫附近", location: "116.397,39.918", type: "景点" }] }) });
  });
  await page.goto("/app/explore");

  const search = page.getByTestId("explore-search");
  await expect(search).toBeVisible();
  await search.fill("北京故宫");
  await search.press("Enter");
  await expect(page.getByTestId("explore-results-panel")).toContainText("故宫博物院", { timeout: 15000 });
  await expect(page.getByTestId("explore-map-fallback")).toBeVisible({ timeout: 15000 });
  await expect(page.getByTestId("explore-results-panel")).toContainText("精选地点");
  await expect(page.getByTestId("explore-results-panel")).not.toContainText("人工复核精选");
  await page.screenshot({ path: `${screenshotsDir}/explore-768x1024.png` });
});

test("footprint calendar uses real dates and the footprint map is honest", async ({ page }) => {
  await installCleanPage(page);
  await installNoBrowserMap(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  const now = new Date();
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  await page.goto("/app");
  await page.evaluate((visitedAt) => {
    const visit = {
      id: "e2e-visit",
      placeId: "forbidden-city",
      cityId: "beijing",
      visitedAt,
      note: "浏览器验收足迹",
      photoUrls: [],
      moodTags: [],
      createdAt: `${visitedAt}T00:00:00.000Z`,
      updatedAt: `${visitedAt}T00:00:00.000Z`,
    };
    window.localStorage.setItem("qunawan.visits", JSON.stringify([visit]));
  }, date);
  await page.reload();
  await page.getByRole("link", { name: "探索" }).click();
  await page.getByRole("button", { name: "我的足迹" }).click();

  await expect(page.getByRole("heading", { name: "我的游玩足迹" })).toBeVisible();
  const calendarTitle = page.getByRole("heading", { name: "日历视图" });
  const calendarPanel = page.locator(".footprint-aside");
  await expect(calendarTitle).toBeVisible();
  const desktopTitleBox = await calendarTitle.boundingBox();
  expect(desktopTitleBox?.width ?? 0).toBeGreaterThanOrEqual(64);
  expect(desktopTitleBox?.height ?? Infinity).toBeLessThanOrEqual(48);
  expect(await calendarPanel.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  await expect(page.getByRole("button", { name: `筛选 ${date}` })).toBeVisible();
  await expect(page.getByTestId("explore-map-fallback")).toBeVisible({ timeout: 15000 });
  await page.getByRole("button", { name: `筛选 ${date}` }).click();
  await expect(page.getByRole("heading", { name: `${date} 的足迹` })).toBeVisible();
  await expect(page.getByRole("heading", { name: "故宫博物院", exact: true })).toBeVisible();
  await expect(page.locator(".footprint-calendar button")).toHaveCount(new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate());
  const beforeMonth = await page.locator(".footprint-calendar").getAttribute("aria-label");
  await page.getByRole("button", { name: "下个月" }).click();
  await expect(page.locator(".footprint-calendar")).not.toHaveAttribute("aria-label", beforeMonth ?? "");
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileTitleBox = await calendarTitle.boundingBox();
  expect(mobileTitleBox?.width ?? 0).toBeGreaterThanOrEqual(64);
  expect(mobileTitleBox?.height ?? Infinity).toBeLessThanOrEqual(48);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: `${screenshotsDir}/footprint-current-month.png` });
});

test("legacy footprint entry consolidates into the explore footprint tab", async ({ page }) => {
  await installCleanPage(page);
  await installNoBrowserMap(page);
  await page.goto("/footprint");

  await expect(page).toHaveURL(/\/app\/explore\?tab=footprint$/);
  await expect(page.getByRole("button", { name: "我的足迹" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "我的游玩足迹" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "主控制台导航" }).getByRole("link", { name: "足迹" })).toHaveCount(0);
});

test("sidebar collapse, mobile history drawer, and narrow layouts have no horizontal overflow", async ({ page }) => {
  await installCleanPage(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/app");
  const primaryNav = page.getByRole("navigation", { name: "主控制台导航" });
  await expect(primaryNav.getByRole("link", { name: "足迹" })).toHaveCount(0);
  await expect(page.locator("aside").getByRole("link", { name: "随机推荐" })).toHaveCount(0);
  await expect(page.locator("aside").getByRole("link", { name: "收藏" })).toHaveCount(0);
  const sidebar = page.locator("aside").first();
  await expect(page.getByRole("button", { name: "折叠侧边栏" })).toBeVisible();
  await page.getByRole("button", { name: "折叠侧边栏" }).click();
  await expect(page.getByRole("button", { name: "展开侧边栏" })).toBeVisible();
  const collapsedBox = await sidebar.boundingBox();
  await expect.poll(async () => (await sidebar.boundingBox())?.width ?? 0, { timeout: 1500 }).toBeLessThan(100);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  // Collapsed rail: exactly one new-conversation action, no per-conversation
  // icon buttons and no duplicated "+" button.
  await expect(sidebar.getByRole("button", { name: "新建对话" })).toHaveCount(1);
  expect(await sidebar.locator(".qn-sidebar-toggle").count()).toBe(1);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.getByRole("button", { name: "历史对话" }).click();
  await expect(page.getByRole("dialog", { name: "历史对话" })).toBeVisible();
  await page.getByRole("button", { name: "关闭历史对话" }).click();
  await expect(page.getByRole("dialog", { name: "历史对话" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: `${screenshotsDir}/console-390x844.png` });
});

test("repeated new-conversation clicks reuse the empty draft", async ({ page }) => {
  await installCleanPage(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/app");

  const newButton = page.getByRole("button", { name: "新建对话" }).first();
  await expect(newButton).toBeVisible();
  // Three rapid clicks must not create three empty sessions.
  await newButton.click();
  await newButton.click();
  await newButton.click();
  const count = await page.evaluate(() => JSON.parse(localStorage.getItem("qunawan.conversations") || "[]").length);
  expect(count).toBe(1);
  const draftCount = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("qunawan.conversations") || "[]").filter(
      (conv: { title: string }) => conv.title === "新建旅行对话",
    ).length,
  );
  expect(draftCount).toBe(1);

  // Once the draft contains a message, "new" creates a second conversation.
  const composer = page.locator("textarea");
  await composer.fill("我想去南锣鼓巷");
  await composer.press("Enter");
  await expect(page.getByTestId("agent-question-partySize")).toBeVisible();
  await newButton.click();
  const countAfterMessage = await page.evaluate(() => JSON.parse(localStorage.getItem("qunawan.conversations") || "[]").length);
  expect(countAfterMessage).toBe(2);
});

test("amap-js health leaves checking after a real map load attempt", async ({ page }) => {
  await installCleanPage(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  // Dark settings page (acceptance case 16).
  await page.addInitScript(() => window.localStorage.setItem("qunawan.theme", "night"));
  // Simulate a browser where the AMap script cannot be reached.
  await page.route("https://webapi.amap.com/**", async (route) => route.abort());
  await page.goto("/app/explore");
  await page.waitForTimeout(1600);
  // SPA navigation keeps the loader health state (same as a real user).
  await page.locator("aside").getByRole("link", { name: "设置" }).click();
  await page.getByRole("button", { name: "服务状态" }).click();

  const amapRow = page.locator(".service-health-card", { hasText: "高德 JS 地图" });
  await expect(amapRow).toBeVisible();
  await expect(amapRow).not.toContainText("正在检查");
  // The loader settled to a real outcome: unreachable (or not configured),
  // never a permanent "checking" state and never a fake "online".
  const rowText = await amapRow.innerText();
  expect(rowText).toMatch(/已配置 · (在线|不可达|降级)|未配置 · 未配置/);
});

test("768px explore tabs render on one line without horizontal overflow", async ({ page }) => {
  await installCleanPage(page);
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/app/explore");

  const tab = page.getByRole("button", { name: "地图探索" });
  await expect(tab).toBeVisible();
  await expect(tab).toHaveCSS("white-space", "nowrap");
  // Single-line tab: anything close to one row (< 60px) proves the label is
  // not wrapping character by character.
  const tabBox = await tab.boundingBox();
  expect(tabBox).not.toBeNull();
  expect(tabBox!.height).toBeLessThanOrEqual(60);

  // Header title and segmented control stack when space is tight.
  const header = page.locator(".explore-header").first();
  await expect(header).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("final AI guide shows one consistent source story with display labels", async ({ page }) => {
  await installCleanPage(page);
  await page.route("https://webapi.amap.com/**", async (route) => route.abort());
  const startDate = await page.evaluate(() => {
    const date = new Date();
    date.setDate(date.getDate() + 2);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  });
  const consoleIssues: string[] = [];
  page.on("pageerror", (error) => consoleIssues.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") {
      consoleIssues.push(`${message.type()}: ${message.text()}`);
    }
  });

  const planSession = {
    id: "ps-e2e-final",
    cityId: "beijing",
    destination: "南锣鼓巷",
    origin: "北京站",
    date: startDate,
    endDate: startDate,
    companion: "朋友",
    budgetLevel: "100to300",
    mode: "manual",
    theme: "胡同",
    candidatePlaceNames: ["南锣鼓巷"],
    selectedPlaceIds: ["nanluoguxiang"],
    summary: "南锣鼓巷周末半日路线",
    weatherAdvice: "多云 18–26°C",
    budgetText: "约 200 元",
    timeline: [
      { time: "10:00", title: "南锣鼓巷主街", description: "从南口进入主街。", icon: "map-pin" },
      { time: "12:00", title: "午餐与咖啡", description: "选小胡同里的咖啡馆。", icon: "coffee" },
    ],
    transportOptions: [{ id: "amap-transit", mode: "subway", title: "公共交通", durationMinutes: 28, costText: "约 4 元", detail: "高德真实路线", source: "amap" }],
    sourceAudit: [
      { id: "source-user-destination", label: "南锣鼓巷", source: "user", status: "ready", detail: "来自用户最终确认的目的地。" },
      { id: "source-research", label: "攻略检索", source: "serper", status: "ready", detail: "Evidence Pack 已保留来源链接。" },
      { id: "source-weather", label: "真实出行日期天气", source: "amap", status: "ready", detail: "按用户确认的日期返回供应商预报。" },
      { id: "source-route", label: "用户所选交通路线", source: "amap", status: "ready", detail: "路线来自高德真实起终点。" },
      { id: "source-guide-writer", label: "攻略写作", source: "deepseek", status: "ready", detail: "deepseek/deepseek-chat 返回结构化攻略。" },
    ],
    generatedAt: "2099-01-01T00:00:00.000Z",
    updatedAt: "2099-01-01T00:00:00.000Z",
    persistence: "local",
    provider: "deepseek",
    model: "deepseek-chat",
    generationSource: "ai",
    mapState: "live",
    originPoint: { lat: 39.9042, lng: 116.427, source: "amap" },
    destinationPoint: { lat: 39.937, lng: 116.403, source: "amap" },
  };
  const replyContent = "### 南锣鼓巷 周末出行方案\n\n已根据 deepseek/deepseek-chat 返回的结构化攻略完成来源核验。\n\n生成来源：deepseek/deepseek-chat；地图状态：高德实时路线。";
  const message = {
    id: "msg-e2e-final",
    conversationId: "conv-e2e-final",
    role: "assistant",
    kind: "guide",
    content: replyContent,
    attachmentIds: [],
    sourceAudit: planSession.sourceAudit,
    createdAt: "2099-01-01T00:00:01.000Z",
    planSessionId: "ps-e2e-final",
    planSessionSnapshot: planSession,
    structuredPayload: {
      version: "agent-turn.v2",
      kind: "guide",
      planningState: {
        destination: "南锣鼓巷",
        partySize: "twoToThree",
        startDate,
        endDate: startDate,
        origin: "北京站",
        originPoint: { lat: 39.9042, lng: 116.427, source: "amap" },
        transportMode: "transit",
        budgetLevel: "100to300",
        preferences: ["拍照"],
        pace: "balanced",
        missingFields: [],
        confirmed: true,
        revision: 6,
      },
      planSession,
      evidence: [],
      replyMarkdown: replyContent,
      suggestedTitle: "南锣鼓巷",
      verification: { ok: true, errors: [], warnings: [], checkedAt: "2099-01-01T00:00:00.000Z", rewriteCount: 0 },
      detailedGuide: {
        schemaVersion: "detailed-guide.v1",
        overview: "南锣鼓巷半日攻略。",
        confirmedInputs: {
          destination: "南锣鼓巷",
          startDate,
          endDate: startDate,
          partySize: "twoToThree",
          origin: "北京站",
          transportMode: "transit",
          budgetLevel: "100to300",
          preferences: ["拍照"],
        },
        reservationChecklist: ["出发前查看官方开放信息。"],
        days: [{
          date: startDate,
          title: "胡同漫步日",
          weather: { date: startDate, status: "available", description: "多云", minTemperatureC: 18, maxTemperatureC: 26, advice: "早晚偏凉。", source: "amap" },
          segments: [
            { startTime: "10:00", title: "南锣鼓巷主街", placeName: "南锣鼓巷", description: "从南口进入主街。", evidenceIds: [] },
          ],
        }],
        diningAreaAdvice: [],
        budgetBreakdown: [{ label: "交通与现场消费", amountText: "约 200 元", evidenceIds: [] }],
        alternatives: [],
        pitfalls: [],
        map: { state: "live", note: "高德已返回真实起终点路线。", routes: [{ id: "amap-transit", mode: "subway", title: "公共交通", durationMinutes: 28, costText: "约 4 元", detail: "高德真实路线", source: "amap" }] },
        sourceAudit: planSession.sourceAudit,
        generatedAt: "2099-01-01T00:00:00.000Z",
      },
      sourceAudit: planSession.sourceAudit,
      provider: "deepseek",
      model: "deepseek-chat",
      generationSource: "ai",
      mapState: "live",
    },
  };
  await page.addInitScript(({ conversation, msg }) => {
    localStorage.clear();
    localStorage.setItem("qunawan.conversations", JSON.stringify([conversation]));
    localStorage.setItem("qunawan.conversation_messages", JSON.stringify([msg]));
  }, {
    conversation: { id: "conv-e2e-final", title: "南锣鼓巷", cityId: "beijing", status: "saved", latestPlanSessionId: "ps-e2e-final", createdAt: "2099-01-01T00:00:00.000Z", updatedAt: "2099-01-01T00:00:00.000Z", persistence: "local" },
    msg: message,
  });

  await page.goto("/app?conversation=conv-e2e-final");
  await expect(page.getByTestId("detailed-guide-card")).toBeVisible();

  const body = page.locator("body");
  // 9. AI success: only DeepSeek/AI source, no rules engine.
  await expect(body).toContainText("deepseek / deepseek-chat");
  await expect(body).not.toContainText("规则引擎");
  // 10. live map: only AMap real route, no "暂无路线" claim.
  await expect(body).toContainText("高德实时路线");
  await expect(body).not.toContainText("暂无可核验路线");
  // 11. Display labels instead of raw protocol enums.
  await expect(body).toContainText("2–3 人");
  await expect(body).toContainText("公共交通");
  await expect(body).not.toContainText("twoToThree");
  await expect(body).not.toContainText(">transit<");
  // 12. Weather card shows date, condition, temperature and AMap source.
  await expect(page.getByTestId("guide-weather-available")).toBeVisible();
  await expect(page.getByTestId("guide-weather-available")).toContainText("多云");
  await expect(page.getByTestId("guide-weather-available")).toContainText("18–26°C");
  await expect(page.getByTestId("guide-weather-available")).toContainText("高德天气");
  // 13. sourceAudit ids and meanings are not duplicated in the DOM.
  const auditLabels = await page.locator(".qn-guide-source-audit > div").allInnerTexts();
  expect(new Set(auditLabels).size).toBe(auditLabels.length);
  // 17. No console errors, warnings or duplicate-key warnings. The only
  // allowed error is the resource load failure caused by this test's own
  // AMap abort fixture (a real browser with a working Key renders fine).
  await page.waitForTimeout(1200);
  const unexpectedIssues = consoleIssues.filter(
    (issue) => !issue.includes("Error with Permissions-Policy") && !issue.includes("Failed to load resource"),
  );
  expect(unexpectedIssues).toEqual([]);
});

test("progressive v2 flow asks one condition at a time and only generates after confirmation", async ({ page }) => {
  await installCleanPage(page);
  let travelAgentCalls = 0;
  await page.route("**/travel-agent**", async (route) => {
    travelAgentCalls += 1;
    await route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "fixture rules path" }) });
  });
  await page.route("**/functions/v1/places-search**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        curated: [],
        pois: [{ id: "amap-origin", name: "北京站", address: "北京市东城区北京站", location: "116.427,39.904", type: "交通设施" }],
      }),
    });
  });
  await page.goto("/app");

  const composer = page.locator("textarea");
  await composer.fill("我想去南锣鼓巷");
  await composer.press("Enter");
  await expect(page.getByTestId("agent-question-partySize")).toBeVisible();
  await expect(page.getByText("攻略生成进度")).toHaveCount(0);
  expect(travelAgentCalls).toBe(0);
  await expect(page.getByText("我想去南锣鼓巷", { exact: true })).toHaveCount(1);
  await expect(page.locator("body")).not.toContainText("保存到行程单");

  await page.getByTestId("agent-option-twoToThree").click();
  await expect(page.getByTestId("agent-question-dateRange")).toBeVisible();
  expect(travelAgentCalls).toBe(0);

  const dates = await page.evaluate(() => {
    const start = new Date();
    start.setDate(start.getDate() + 2);
    const value = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    return [value(start), value(start)];
  });
  await page.getByTestId(`agent-date-${dates[0]}`).click();
  await page.getByRole("button", { name: "确认日期" }).click();
  await expect(page.getByTestId("agent-question-origin")).toBeVisible();

  await page.getByPlaceholder("输入小区、地铁站、商圈、学校或车站").fill("北京站");
  await page.getByRole("button", { name: "搜索", exact: true }).click();
  await page.getByRole("button", { name: "选择出发地 北京站" }).click();
  await expect(page.getByTestId("agent-question-transportMode")).toBeVisible();

  await page.getByTestId("agent-option-transit").click();
  expect(travelAgentCalls).toBe(0);
  const confirmation = page.getByTestId("planning-confirmation-card");
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole("button", { name: /预算/ }).click();
  await expect(page.getByTestId("agent-question-budgetLevel")).toBeVisible();
  await page.getByTestId("agent-option-100to300").click();
  await expect(page.getByTestId("planning-confirmation-card").last()).toBeVisible();
  await page.getByTestId("planning-confirmation-card").last().getByRole("button", { name: /偏好/ }).click();
  await expect(page.getByTestId("agent-question-preferences")).toBeVisible();
  await page.getByTestId("agent-option-拍照").click();
  await expect(page.getByTestId("planning-confirmation-card").last()).toBeVisible();
  await expect(page.locator("body")).not.toContainText("南锣鼓巷 周末出行方案");
  expect(travelAgentCalls).toBe(0);

  await page.getByRole("button", { name: "确认并生成攻略" }).last().click();
  expect(travelAgentCalls).toBe(1);
  const guide = page.getByTestId("detailed-guide-card");
  await expect(guide).toBeVisible({ timeout: 15000 });
  await guide.scrollIntoViewIfNeeded();
  await expect(page.getByText("尚无该日期的可靠预报").first()).toBeVisible();
  await expect(page.getByText("保存到行程单").first()).toBeVisible();
  await page.screenshot({ path: `${screenshotsDir}/progressive-confirmed-guide.png` });

  await page.getByRole("button", { name: "保存到行程单" }).last().click();
  await expect(page).toHaveURL(/\/app\/trips\/trip-/);
  await page.getByRole("button", { name: "标记整个行程已完成" }).click();
  await expect(page.getByRole("status")).toContainText("新增 1 条足迹记录");
  await page.goto("/app/explore?tab=footprint");
  await expect(page.getByRole("heading", { name: "南锣鼓巷", exact: true })).toBeVisible({ timeout: 15000 });
});

test("progressive planning state and messages restore after refresh", async ({ page }) => {
  await installCleanPage(page);
  await page.route("**/travel-agent**", async (route) => {
    await route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "fixture rules path" }) });
  });
  await page.route("**/functions/v1/places-search**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        curated: [],
        pois: [{ id: "amap-refresh-origin", name: "北京站", address: "北京市东城区北京站", location: "116.427,39.904", type: "交通设施" }],
      }),
    });
  });
  await page.goto("/app");
  await page.locator("textarea").fill("我想去南锣鼓巷");
  await page.locator("textarea").press("Enter");
  await page.getByTestId("agent-option-twoToThree").click();
  const date = await page.evaluate(() => {
    const next = new Date();
    next.setDate(next.getDate() + 2);
    return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
  });
  await page.getByTestId(`agent-date-${date}`).click();
  await page.getByRole("button", { name: "确认日期" }).click();
  await page.getByPlaceholder("输入小区、地铁站、商圈、学校或车站").fill("北京站");
  await page.getByRole("button", { name: "搜索", exact: true }).click();
  await page.getByRole("button", { name: "选择出发地 北京站" }).click();
  await page.getByTestId("agent-option-transit").click();
  await expect(page.getByTestId("planning-confirmation-card").last()).toBeVisible();

  await page.reload();
  await expect(page.getByTestId("planning-confirmation-card").last()).toBeVisible();
  await expect(page.locator("body")).toContainText("南锣鼓巷");
  await expect(page.locator("body")).not.toContainText("南锣鼓巷 周末出行方案");
  await page.screenshot({ path: `${screenshotsDir}/progressive-refresh-confirmation.png` });
});

test("confirmed guide run survives SPA route changes and keeps one run", async ({ page }) => {
  const startDate = await page.evaluate(() => {
    const date = new Date();
    date.setDate(date.getDate() + 2);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  });
  const conversation = {
    id: "conv-route-recovery",
    title: "南锣鼓巷",
    cityId: "beijing",
    status: "needs_confirmation",
    createdAt: "2026-08-13T00:00:00.000Z",
    updatedAt: "2026-08-13T00:00:00.000Z",
    persistence: "local",
    planningState: {
      destination: "南锣鼓巷",
      partySize: "twoToThree",
      startDate,
      endDate: startDate,
      origin: "北京站",
      originPoint: { lat: 39.9042, lng: 116.427, source: "amap" },
      transportMode: "transit",
      budgetLevel: "100to300",
      preferences: ["拍照"],
      pace: "balanced",
      missingFields: [],
      confirmed: false,
      revision: 6,
    },
  };
  const confirmation = {
    version: "agent-turn.v2",
    kind: "confirmation",
    planningState: conversation.planningState,
    sourceAudit: [],
    provider: "rules",
    model: "test",
    generationSource: "rules",
    mapState: "unavailable",
    replyMarkdown: "已收集条件，请确认。",
  };
  await page.addInitScript(({ seededConversation, seededMessage }) => {
    localStorage.clear();
    localStorage.setItem("qunawan.conversations", JSON.stringify([seededConversation]));
    localStorage.setItem("qunawan.conversation_messages", JSON.stringify([seededMessage]));
  }, {
    seededConversation: conversation,
    seededMessage: {
      id: "msg-route-confirmation",
      conversationId: conversation.id,
      role: "assistant",
      kind: "confirmation",
      content: confirmation.replyMarkdown,
      attachmentIds: [],
      sourceAudit: [],
      createdAt: "2026-08-13T00:00:01.000Z",
      structuredPayload: confirmation,
    },
  });
  let travelAgentCalls = 0;
  await page.route("**/travel-agent", async (route) => {
    travelAgentCalls += 1;
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "fixture rules path" }) });
  });
  await page.goto(`/app?conversation=${conversation.id}`);
  await page.getByTestId("planning-confirmation-card").getByRole("button", { name: "确认并生成攻略" }).click();
  await expect(page.getByText("攻略生成进度")).toBeVisible({ timeout: 1500 });
  await page.getByRole("navigation", { name: "主控制台导航" }).getByRole("link", { name: "探索" }).click();
  await page.waitForTimeout(150);
  await page.getByRole("navigation", { name: "主控制台导航" }).getByRole("link", { name: "首页" }).click();
  await expect(page.getByText("攻略生成进度")).toBeVisible({ timeout: 15000 });
  await expect(page.getByTestId("detailed-guide-card")).toBeVisible({ timeout: 15000 });
  expect(travelAgentCalls).toBe(1);
});

test("free-text origin search uses AMap geocoding instead of fixed shortcuts", async ({ page }) => {
  await installCleanPage(page);
  await page.route("**/travel-agent**", async (route) => {
    await route.fulfill({
      status: 404,
      contentType: "application/json",
      body: JSON.stringify({ error: "fixture rules path" }),
    });
  });
  await page.route("**/functions/v1/places-search**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ curated: [], pois: [] }),
    });
  });
  await page.route("**/functions/v1/amap-proxy**", async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get("kind") !== "geocode") return route.continue();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ geocodes: [{ formatted_address: "北京市海淀区首都师范大学", location: "116.304,39.915" }] }),
    });
  });
  await page.goto("/app");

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

  const origin = page.getByPlaceholder("输入小区、地铁站、商圈、学校或车站");
  await origin.fill("首都师范大学");
  await page.getByRole("button", { name: "搜索", exact: true }).click();
  const candidate = page.getByRole("button", { name: "选择出发地 北京市海淀区首都师范大学" });
  await expect(candidate).toBeVisible();
  await expect(page.getByText("支持搜索任意小区、地铁站、商圈、学校、车站或地址。输入内容会先请求高德 POI，找不到 POI 时再用高德地理编码，不受固定候选限制。")).toBeVisible();
  await candidate.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${screenshotsDir}/free-text-origin-search.png` });
});

test("explore markers select result cards and start an isolated local clarification conversation", async ({ page }) => {
  const oldConversation = {
    id: "conv-explore-old",
    title: "旧会话",
    cityId: "beijing",
    status: "planning",
    createdAt: "2026-08-13T00:00:00.000Z",
    updatedAt: "2026-08-13T00:00:00.000Z",
    persistence: "local",
  };
  await page.addInitScript((seededConversation) => {
    class TestMap {
      addControl() {}
      destroy() {}
      setCenter() {}
      setZoom() {}
      setFitView() {}
    }
    class TestMarker {
      options: any;
      clickHandler: (() => void) | undefined;
      constructor(options: any) {
        this.options = options;
        (window as any).__exploreMarkers.push(this);
      }
      setMap() {}
      on(event: string, handler: () => void) { if (event === "click") this.clickHandler = handler; }
      setContent(content: unknown) { this.options.content = content; }
      setLabel(label: unknown) { this.options.label = label; }
      setzIndex(value: number) { this.options.zIndex = value; }
      getExtData() { return this.options.extData; }
    }
    (window as any).__exploreMarkers = [];
    (window as any).AMap = {
      Map: TestMap,
      Marker: TestMarker,
      Scale: class {},
      ToolBar: class {},
      Driving: class { search() {} },
      Transfer: class { search() {} },
      Walking: class { search() {} },
      plugin: (_names: string[], callback: () => void) => callback(),
    };
    if (!sessionStorage.getItem("explore-handoff-seeded")) {
      localStorage.clear();
      localStorage.setItem("qunawan.conversations", JSON.stringify([seededConversation]));
      localStorage.setItem("qunawan.conversation_messages", JSON.stringify([{
        id: "msg-explore-old",
        conversationId: seededConversation.id,
        role: "user",
        kind: "text",
        content: "旧会话不能被污染",
        attachmentIds: [],
        sourceAudit: [],
        createdAt: "2026-08-13T00:00:01.000Z",
      }]));
      sessionStorage.setItem("explore-handoff-seeded", "1");
    }
  }, oldConversation);
  const fixtureHits = await installAgentRoute(page, "rules");
  await page.goto("/app/explore");

  await expect(page.getByTestId("explore-map-canvas")).toBeVisible({ timeout: 15000 });
  await expect.poll(() => page.evaluate(() => (window as any).__exploreMarkers.length)).toBeGreaterThan(1);
  await expect(page.getByTestId("explore-marker-count")).toContainText("真实坐标");
  await expect(page.getByTestId("explore-result-forbidden-city")).toHaveAttribute("aria-selected", "true");
  await expect.poll(() => page.evaluate(() => (window as any).__exploreMarkers[0]?.options?.label?.content ?? "")).toContain("故宫博物院");

  await page.evaluate(() => (window as any).__exploreMarkers[1].clickHandler());
  const selectedResultId = await page.evaluate(() => (window as any).__exploreMarkers[1].getExtData().placeId);
  await expect(page.getByTestId(`explore-result-${selectedResultId}`)).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "以此规划" }).click();
  await expect(page).toHaveURL(/\/app\?conversation=conv-/);
  await expect(page).not.toHaveURL(new RegExp(oldConversation.id));
  await expect(page.getByText(/我想去/)).toBeVisible();
  await expect(page.getByTestId("agent-question-partySize")).toBeVisible();
  expect(fixtureHits.travelAgent).toBe(0);
  await page.reload();
  await expect(page.getByTestId("agent-question-partySize")).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("qunawan.conversations") || "[]").length)).toBe(2);
});
