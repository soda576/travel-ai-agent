import assert from "node:assert/strict";

import {
  createLiveVerificationReport,
  hasBasicFallbackVerification,
  hasPassedLiveVerification,
  isDirectExecution,
} from "./verify-live-api-chain.mjs";

const { test } = process.env.VITEST
  ? await import("vitest")
  : await import("node:test");

test("live verification report retains provider provenance and normalizes planning intent", async () => {
  const responses = [
    Array.from({ length: 99 }, (_, index) => ({
      id: index === 0 ? "nanluoguxiang" : `place-${index}`,
      name: index === 0 ? "南锣鼓巷" : `地点 ${index}`,
      curation_status: "curated",
    })),
    { status: "1", lives: [{}] },
    { curated: [{ name: "南锣鼓巷" }], pois: [{}] },
    {
      source: "serper",
      providers: ["serper"],
      providerOutcomes: [{ provider: "serper", outcome: "success", cardCount: 1 }],
      articles: [{ sourceUrl: "https://example.test/nanluo", summary: "公开摘要" }],
    },
    {
      provider: "deepseek",
      schemaVersion: "planning-intent.v1",
      fallback: false,
      result: { destinationQuery: "南锣鼓巷" },
    },
    {
      provider: "deepseek",
      model: "deepseek-chat",
      result: { timeline: [], mapPoints: [], pitfalls: [] },
    },
    {
      type: "result",
      data: {
        version: "agent-turn.v2",
        kind: "guide",
        provider: "deepseek",
        model: "deepseek-chat",
        generationSource: "ai",
        mapState: "unavailable",
        mapReason: "真实起终点路线暂不可用，未使用估算坐标。",
        replyMarkdown: "### 南锣鼓巷 周末出行方案\n\n已根据 deepseek/deepseek-chat 返回的结构化攻略完成来源核验。\n\n生成来源：deepseek/deepseek-chat；地图状态：暂无可核验路线。",
        planSession: { id: "live-plan", generationSource: "ai", provider: "deepseek", model: "deepseek-chat", mapState: "unavailable" },
        detailedGuide: { schemaVersion: "detailed-guide.v1", days: [] },
        verification: { ok: true },
        sourceAudit: [{ id: "source-1", label: "测试", source: "curated" }, { id: "source-weather", label: "天气", source: "weather" }],
      },
    },
  ];
  let requestIndex = 0;

  const report = await createLiveVerificationReport({
    env: {
      VITE_SUPABASE_URL: "https://project.example.test",
      VITE_SUPABASE_ANON_KEY: "public-test-key",
      VITE_API_BASE_URL: "https://project.example.test/functions/v1",
    },
    fetchImpl: async () => new Response(JSON.stringify(responses[requestIndex++]), { status: 200 }),
  });

  assert.equal(report.inspiration.status, 200);
  assert.ok(["serper", "serpapi", "tavily"].includes(report.inspiration.source));
  assert.deepEqual(report.inspiration.providers, ["serper"]);
  assert.equal(report.inspiration.articleCount, 1);
  assert.deepEqual(report.inspiration.providerOutcomes, [{ provider: "serper", outcome: "success", cardCount: 1 }]);
  assert.equal(report.intent.status, 200);
  assert.equal(report.intent.schemaVersion, "planning-intent.v1");
  assert.equal(report.intent.destinationQuery, "南锣鼓巷");
  assert.equal(hasBasicFallbackVerification(report), true);
  assert.equal(hasPassedLiveVerification(report), true);
});

const validReport = () => ({
  catalog: { status: 200, curatedCount: 99, hasNanluoguxiang: true },
  amap: { status: 200, providerStatus: "1", weatherRows: 1 },
  places: { status: 200, curatedMatchCount: 1, amapPoiCount: 1 },
  inspiration: {
    status: 200,
    source: "serper",
    providers: ["serper"],
    providerOutcomes: [{ provider: "serper", outcome: "success", cardCount: 3 }],
    articleCount: 3,
    safeLinks: true,
    summariesBounded: true,
  },
  intent: { status: 200, schemaVersion: "planning-intent.v1", destinationQuery: "南锣鼓巷", fallback: false },
  llm: { status: 200, hasGuideSchema: true },
  travelAgent: {
    status: 200,
    hasResult: true,
    version: "agent-turn.v2",
    kind: "guide",
    hasDetailedGuide: true,
    verificationOk: true,
    hasSourceAudit: true,
    provider: "deepseek",
    model: "deepseek-chat",
    generationSource: "ai",
    mapState: "unavailable",
    mapReason: "真实起终点路线暂不可用，未使用估算坐标。",
    planSessionGenerationSource: "ai",
    planSessionProvider: "deepseek",
    planSessionModel: "deepseek-chat",
    planSessionMapState: "unavailable",
    mapStateConsistent: true,
    sourceAuditIdsUnique: true,
    markdownHasRulesFallback: false,
    markdownHasUnverifiedMapText: false,
    markdownHasRawEnum: false,
    weatherSource: "weather",
    routeSource: null,
    weatherDatesFromAmap: true,
  },
});

test("full provider verification requires a successful Serper outcome", () => {
  assert.equal(hasPassedLiveVerification(validReport()), true);

  const tavilyFallback = validReport();
  tavilyFallback.inspiration = {
    ...tavilyFallback.inspiration,
    source: "tavily",
    providers: ["tavily"],
    providerOutcomes: [{ provider: "tavily", outcome: "success", cardCount: 3 }],
  };
  assert.equal(hasBasicFallbackVerification(tavilyFallback), true);
  assert.equal(hasPassedLiveVerification(tavilyFallback), false);

  const rulesAgent = validReport();
  rulesAgent.travelAgent = {
    ...rulesAgent.travelAgent,
    provider: "rules",
    model: "deterministic-rules-v1",
    generationSource: "rules",
  };
  assert.equal(hasBasicFallbackVerification(rulesAgent), true);
  assert.equal(hasPassedLiveVerification(rulesAgent), false);
});

test("verification rejects unknown sources and invalid planning intent", () => {
  const unknownSource = validReport();
  unknownSource.inspiration.source = "fallback";
  assert.equal(hasBasicFallbackVerification(unknownSource), false);
  assert.equal(hasPassedLiveVerification(unknownSource), false);

  const invalidIntent = validReport();
  invalidIntent.intent.schemaVersion = "guide.v1";
  assert.equal(hasBasicFallbackVerification(invalidIntent), false);
  invalidIntent.intent.schemaVersion = "planning-intent.v1";
  invalidIntent.intent.destinationQuery = "故宫";
  assert.equal(hasPassedLiveVerification(invalidIntent), false);
});

test("full provider verification rejects every missing V2 guide proof and estimated maps", () => {
  for (const field of ["version", "kind", "hasDetailedGuide", "verificationOk", "hasSourceAudit"]) {
    const report = validReport();
    delete report.travelAgent[field];
    assert.equal(hasPassedLiveVerification(report), false, `missing ${field} must not pass`);
  }

  const estimatedMap = validReport();
  estimatedMap.travelAgent.mapState = "estimated";
  assert.equal(hasPassedLiveVerification(estimatedMap), false);

  const unexplainedUnavailable = validReport();
  unexplainedUnavailable.travelAgent.mapReason = null;
  assert.equal(hasPassedLiveVerification(unexplainedUnavailable), false);
});

test("full provider verification rejects source-contract violations", () => {
  // AI success must never carry a rules fallback claim in the markdown.
  const rulesMarkdown = validReport();
  rulesMarkdown.travelAgent.markdownHasRulesFallback = true;
  assert.equal(hasPassedLiveVerification(rulesMarkdown), false);

  // live map must never claim an unverified route and must cite amap.
  const liveWithUnverifiedText = validReport();
  liveWithUnverifiedText.travelAgent.mapState = "live";
  liveWithUnverifiedText.travelAgent.planSessionMapState = "live";
  liveWithUnverifiedText.travelAgent.markdownHasUnverifiedMapText = true;
  liveWithUnverifiedText.travelAgent.routeSource = "amap";
  assert.equal(hasPassedLiveVerification(liveWithUnverifiedText), false);

  const liveWithRulesRoute = validReport();
  liveWithRulesRoute.travelAgent.mapState = "live";
  liveWithRulesRoute.travelAgent.planSessionMapState = "live";
  liveWithRulesRoute.travelAgent.routeSource = "rules";
  assert.equal(hasPassedLiveVerification(liveWithRulesRoute), false);

  const liveOk = validReport();
  liveOk.travelAgent.mapState = "live";
  liveOk.travelAgent.planSessionMapState = "live";
  liveOk.travelAgent.markdownHasUnverifiedMapText = false;
  liveOk.travelAgent.routeSource = "amap";
  liveOk.travelAgent.weatherSource = "amap";
  assert.equal(hasPassedLiveVerification(liveOk), true);

  // Duplicate audit ids and inconsistent top-level/planSession metadata fail.
  const duplicateIds = validReport();
  duplicateIds.travelAgent.sourceAuditIdsUnique = false;
  assert.equal(hasPassedLiveVerification(duplicateIds), false);

  const inconsistentMetadata = validReport();
  inconsistentMetadata.travelAgent.planSessionGenerationSource = "rules";
  assert.equal(hasPassedLiveVerification(inconsistentMetadata), false);

  // Raw protocol enums must never leak into the final markdown.
  const rawEnum = validReport();
  rawEnum.travelAgent.markdownHasRawEnum = true;
  assert.equal(hasPassedLiveVerification(rawEnum), false);

  // Weather results must come from amap when available.
  const weatherNotAmap = validReport();
  weatherNotAmap.travelAgent.weatherDatesFromAmap = false;
  assert.equal(hasPassedLiveVerification(weatherNotAmap), false);
});

test("direct verifier execution accepts a relative script path", () => {
  assert.equal(
    isDirectExecution("scripts/verify-live-api-chain.mjs", "file:///Users/soda/Code/travel/scripts/verify-live-api-chain.mjs"),
    true,
  );
});
