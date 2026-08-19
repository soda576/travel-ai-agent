import { chromium } from "@playwright/test";

/**
 * Monochrome redesign acceptance screenshots (Task 11).
 * Output: docs/acceptance/screenshots/monochrome-redesign/
 */
const baseURL = "http://127.0.0.1:4173";
const outDir = "docs/acceptance/screenshots/monochrome-redesign";

const cleanState = async (page) => {
  await page.addInitScript(() => {
    if (window.sessionStorage.getItem("mono-shot-clean")) return;
    window.localStorage.clear();
    window.sessionStorage.setItem("mono-shot-clean", "1");
  });
};

const seedConversation = async (page, message) => {
  await page.addInitScript(({ msg }) => {
    const now = new Date().toISOString();
    const conversation = {
      id: "conv-shot",
      title: "南锣鼓巷周末计划",
      cityId: "beijing",
      status: msg ? "planning" : "needs_confirmation",
      createdAt: now,
      updatedAt: now,
      persistence: "local",
    };
    window.localStorage.setItem("qunawan.conversations", JSON.stringify([conversation]));
    if (msg) {
      window.localStorage.setItem("qunawan.conversation_messages", JSON.stringify([{
        id: "msg-shot",
        conversationId: conversation.id,
        role: "assistant",
        kind: "question",
        content: "已识别目的地，先确认同行人数。",
        attachmentIds: [],
        sourceAudit: [],
        createdAt: now,
        structuredPayload: {
          version: "agent-turn.v2",
          kind: "clarification",
          planningState: {
            destination: "南锣鼓巷",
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
          provider: "rules",
          model: "local",
          generationSource: "rules",
          mapState: "unavailable",
        },
      }]));
    }
  }, { msg: message });
};

const seedGuide = async (page) => {
  await page.addInitScript(() => {
    const now = new Date().toISOString();
    const startDate = "2099-01-01";
    const planSession = {
      id: "ps-shot",
      cityId: "beijing",
      destination: "南锣鼓巷",
      origin: "北京站",
      date: startDate,
      companion: "朋友",
      budgetLevel: "medium",
      mode: "search",
      theme: "胡同",
      candidatePlaceNames: ["南锣鼓巷"],
      selectedPlaceIds: ["nanluoguxiang"],
      summary: "南锣鼓巷周末半日路线",
      weatherAdvice: "多云 18–26°C",
      budgetText: "约 200 元",
      timeline: [
        { time: "10:00", title: "南锣鼓巷主街", description: "从南口进入主街，先逛两侧胡同。", icon: "MapPin" },
        { time: "12:00", title: "午餐与咖啡", description: "避开主街排队，选小胡同里的咖啡馆。", icon: "Coffee" },
        { time: "14:00", title: "北锣鼓巷收尾", description: "人少更安静，适合拍照散步。", icon: "Camera" },
      ],
      transportOptions: [],
      sourceAudit: [
        { id: "sa-1", label: "南锣鼓巷", source: "curated", status: "ready", detail: "已复核" },
      ],
      generatedAt: now,
      updatedAt: now,
      persistence: "local",
      provider: "deepseek",
      model: "deepseek-chat",
      generationSource: "ai",
      mapState: "live",
    };
    const conversation = {
      id: "conv-guide",
      title: "南锣鼓巷",
      cityId: "beijing",
      status: "saved",
      latestPlanSessionId: "ps-shot",
      createdAt: now,
      updatedAt: now,
      persistence: "local",
    };
    window.localStorage.setItem("qunawan.conversations", JSON.stringify([conversation]));
    window.localStorage.setItem("qunawan.conversation_messages", JSON.stringify([{
      id: "msg-guide",
      conversationId: conversation.id,
      role: "assistant",
      kind: "guide",
      content: "### 南锣鼓巷 周末出行方案\n\n以下是可执行的半日路线。",
      attachmentIds: [],
      sourceAudit: [{ id: "sa-1", label: "南锣鼓巷", source: "curated", status: "ready", detail: "已复核" }],
      createdAt: now,
      planSessionId: "ps-shot",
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
        evidence: [
          { id: "ev-1", provider: "curated", sourceType: "curated", title: "南锣鼓巷精选地点", summary: "东城区胡同街区，适合拍照与咖啡馆。", claims: [], relatedPlaceNames: ["南锣鼓巷"], retrievedAt: now },
        ],
        replyMarkdown: "### 南锣鼓巷 周末出行方案\n\n以下是可执行的半日路线。",
        suggestedTitle: "南锣鼓巷",
        verification: { ok: true, notes: ["来源已核验"] },
        detailedGuide: {
          schemaVersion: "detailed-guide.v1",
          overview: "南锣鼓巷半日攻略：避开主街人流，走两侧小胡同。",
          confirmedInputs: {
            destination: "南锣鼓巷",
            startDate,
            endDate: startDate,
            partySize: "2–3 人",
            origin: "北京站",
            transportMode: "公共交通",
            budgetLevel: "100–300 元",
            preferences: ["拍照"],
          },
          reservationChecklist: ["南锣鼓巷免费开放，无需预约"],
          days: [{
            date: startDate,
            title: "胡同漫步日",
            weather: {
              date: startDate,
              status: "available",
              description: "多云",
              minTemperatureC: 18,
              maxTemperatureC: 26,
              advice: "早晚偏凉，带一件薄外套。",
              source: "amap",
            },
            segments: [
              { startTime: "10:00", title: "南锣鼓巷主街", description: "从南口进入主街，先逛两侧胡同。" },
              { startTime: "12:00", title: "午餐与咖啡", description: "避开主街排队，选小胡同里的咖啡馆。" },
              { startTime: "14:00", title: "北锣鼓巷收尾", description: "人少更安静，适合拍照散步。" },
            ],
          }],
          diningAreaAdvice: ["小胡同里有很多独立咖啡馆"],
          budgetBreakdown: [{ label: "餐饮", amountText: "约 120 元" }, { label: "交通", amountText: "约 30 元" }],
          alternatives: ["雨天可改去国子监附近室内展馆"],
          pitfalls: ["主街周末人流量大，注意保管随身物品"],
          map: { state: "live", note: "路线来自高德，基于北京站到南锣鼓巷的公共交通路线。", routes: [] },
          sourceAudit: [{ id: "sa-1", label: "南锣鼓巷", source: "curated", status: "ready", detail: "已复核" }],
          generatedAt: now,
        },
        sourceAudit: [{ id: "sa-1", label: "南锣鼓巷", source: "curated", status: "ready", detail: "已复核" }],
        provider: "deepseek",
        model: "deepseek-chat",
        generationSource: "ai",
        mapState: "live",
      },
    }]));
  });
};

const seedVisits = async (page) => {
  await page.addInitScript(() => {
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const date = `${month}-${String(now.getDate()).padStart(2, "0")}`;
    window.localStorage.setItem("qunawan.visits", JSON.stringify([
      { id: "v1", placeId: "forbidden-city", cityId: "beijing", visitedAt: date, note: "太和殿前的人比想象中少", photoUrls: [], moodTags: ["周末"], createdAt: date, updatedAt: date },
      { id: "v2", placeId: "nanluoguxiang", cityId: "beijing", visitedAt: date, note: "小胡同的咖啡很安静", photoUrls: [], moodTags: ["放松"], createdAt: date, updatedAt: date },
    ]));
  });
};

const seedTrips = async (page) => {
  await page.addInitScript(() => {
    const now = new Date().toISOString();
    const trip = { id: "trip-1", title: "北海公园周末路线", cityId: "beijing", status: "planning", startDate: "2099-08-19", createdAt: now, updatedAt: now, persistence: "local" };
    const tripDone = { id: "trip-2", title: "故宫与景山", cityId: "beijing", status: "completed", startDate: "2099-08-23", createdAt: now, updatedAt: now, persistence: "local" };
    window.localStorage.setItem("qunawan.trips", JSON.stringify([trip, tripDone]));
    window.localStorage.setItem("qunawan.trip_items", JSON.stringify([
      { id: "ti-1", tripId: "trip-1", time: "09:00", title: "北海公园南门", description: "从南门进园，沿湖散步。", status: "completed" },
      { id: "ti-2", tripId: "trip-1", time: "11:00", title: "琼华岛", description: "登白塔俯瞰中南海方向。", status: "pending" },
      { id: "ti-3", tripId: "trip-1", time: "13:00", title: "什刹海午餐", description: "沿后海找一家老北京涮肉。", status: "pending" },
      { id: "ti-4", tripId: "trip-2", time: "08:30", title: "故宫午门", description: "提前预约，从午门入。", status: "completed" },
      { id: "ti-5", tripId: "trip-2", time: "12:00", title: "景山万春亭", description: "俯瞰故宫全景。", status: "completed" },
    ]));
  });
};

const shots = [
  { name: "landing-light-1440x900", route: "/", width: 1440, height: 900 },
  { name: "landing-dark-390x844", route: "/", width: 390, height: 844, dark: true },
  { name: "agent-sidebar-expanded-1280x720", route: "/app", width: 1280, height: 720, seed: seedConversation },
  { name: "agent-sidebar-collapsed-1280x720", route: "/app", width: 1280, height: 720, collapsed: true, seed: seedConversation },
  { name: "agent-progressive-question-390x844", route: "/app", width: 390, height: 844, seed: (p) => seedConversation(p, { kind: "question" }) },
  { name: "agent-detailed-guide-1440x900", route: "/app?conversation=conv-guide", width: 1440, height: 900, seed: seedGuide },
  { name: "explore-map-results-1440x900", route: "/app/explore", width: 1440, height: 900 },
  { name: "explore-mobile-results-390x844", route: "/app/explore", width: 390, height: 844, mobileResults: true },
  { name: "footprint-768x1024", route: "/app/explore?tab=footprint", width: 768, height: 1024, seed: seedVisits },
  { name: "trips-list-1280x720", route: "/app/trips", width: 1280, height: 720, seed: seedTrips },
  { name: "trip-detail-1440x900", route: "/app/trips/trip-1", width: 1440, height: 900, seed: seedTrips },
  { name: "settings-light-1280x720", route: "/app/settings", width: 1280, height: 720 },
  { name: "settings-dark-1280x720", route: "/app/settings", width: 1280, height: 720, dark: true },
  { name: "place-detail-768x1024", route: "/places/nanluoguxiang", width: 768, height: 1024 },
];

const browser = await chromium.launch();
for (const shot of shots) {
  const page = await browser.newPage({ viewport: { width: shot.width, height: shot.height } });
  await cleanState(page);
  await shot.seed?.(page);
  if (shot.dark) {
    await page.addInitScript(() => window.localStorage.setItem("qunawan.theme", "night"));
  }
  await page.goto(`${baseURL}${shot.route}`);
  await page.waitForTimeout(900);
  if (shot.mobileResults) {
    await page.getByRole("button", { name: /结果/ }).click().catch(() => undefined);
    await page.waitForTimeout(300);
  }
  if (shot.collapsed) {
    await page.getByRole("button", { name: "折叠侧边栏" }).click().catch(() => undefined);
    await page.waitForTimeout(400);
  }
  await page.screenshot({ path: `${outDir}/${shot.name}.png`, fullPage: false });
  console.log(`saved ${shot.name}.png`);
  await page.close();
}
await browser.close();
console.log("done");
