import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const readLocalPublicEnv = (file = process.env.TRAVEL_ENV_FILE ?? ".env.local") => Object.fromEntries(
  readFileSync(file, "utf8")
    .split(/\r?\n/)
    .map((line) => line.match(/^([^=]+)=(.*)$/))
    .filter(Boolean)
    .map(([, key, value]) => [key, value]),
);

export const createLiveVerificationReport = async ({ env, fetchImpl = fetch }) => {
  const baseHeaders = {
    apikey: env.VITE_SUPABASE_ANON_KEY,
    Authorization: `Bearer ${env.VITE_SUPABASE_ANON_KEY}`,
  };

  const call = async (url, options = {}) => {
    const response = await fetchImpl(url, {
      ...options,
      headers: { ...baseHeaders, ...(options.headers ?? {}) },
      signal: AbortSignal.timeout(25_000),
    });
    return { response, body: await response.json().catch(() => ({})) };
  };

  const report = {};
  const { response: catalogResponse, body: catalog } = await call(
    `${env.VITE_SUPABASE_URL}/rest/v1/places?select=id,name,curation_status&city_id=eq.beijing`,
  );
  report.catalog = {
    status: catalogResponse.status,
    curatedCount: Array.isArray(catalog) ? catalog.length : 0,
    hasNanluoguxiang: Array.isArray(catalog) && catalog.some((place) => place.id === "nanluoguxiang" && place.curation_status === "curated"),
  };

  const { response: amapResponse, body: amap } = await call(`${env.VITE_API_BASE_URL}/amap-proxy?kind=weather&adcode=110000`);
  report.amap = { status: amapResponse.status, providerStatus: amap.status ?? null, weatherRows: Array.isArray(amap.lives) ? amap.lives.length : 0 };

  const { response: placesResponse, body: places } = await call(`${env.VITE_API_BASE_URL}/places-search?q=${encodeURIComponent("南锣鼓巷")}&cityId=beijing`);
  report.places = {
    status: placesResponse.status,
    curatedMatchCount: Array.isArray(places.curated) ? places.curated.filter((place) => place.name === "南锣鼓巷").length : 0,
    amapPoiCount: Array.isArray(places.pois) ? places.pois.length : 0,
  };

  const { response: inspirationResponse, body: inspiration } = await call(`${env.VITE_API_BASE_URL}/inspiration-search`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: "北京 南锣鼓巷 周末 攻略", placeName: "南锣鼓巷", cityId: "beijing" }),
  });
  const articles = Array.isArray(inspiration.articles) ? inspiration.articles : [];
  report.inspiration = {
    status: inspirationResponse.status,
    source: inspiration.source ?? null,
    providers: Array.isArray(inspiration.providers) ? inspiration.providers : [],
    providerOutcomes: Array.isArray(inspiration.providerOutcomes)
      ? inspiration.providerOutcomes.map((outcome) => ({
        provider: typeof outcome?.provider === "string" ? outcome.provider : null,
        outcome: typeof outcome?.outcome === "string" ? outcome.outcome : null,
        cardCount: Number.isInteger(outcome?.cardCount) ? outcome.cardCount : 0,
      }))
      : [],
    fallbackReason: inspiration.fallbackReason ? "present" : null,
    articleCount: articles.length,
    safeLinks: articles.every((article) => /^https?:\/\//.test(article.sourceUrl ?? "")),
    summariesBounded: articles.every((article) => (article.summary?.length ?? 0) <= 500),
  };

  const { response: intentResponse, body: intent } = await call(`${env.VITE_API_BASE_URL}/llm-proxy`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "planning-intent", intentText: "我想去南锣鼓巷", cityId: "beijing" }),
  });
  report.intent = {
    status: intentResponse.status,
    provider: intent.provider ?? null,
    schemaVersion: intent.schemaVersion ?? null,
    destinationQuery: typeof intent.result?.destinationQuery === "string" ? intent.result.destinationQuery : null,
    fallback: intent.fallback === true,
  };

  const { response: llmResponse, body: llm } = await call(`${env.VITE_API_BASE_URL}/llm-proxy`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "guide",
      place: {
        id: "nanluoguxiang",
        name: "南锣鼓巷",
        district: "东城区",
        tags: ["胡同", "咖啡"],
        categories: ["胡同街区"],
        nearbyPlaceNames: ["五道营胡同", "北锣鼓巷"],
        recommendation: "避开主街，走两侧小巷。",
      },
      allowedPlaceNames: ["南锣鼓巷", "五道营胡同", "北锣鼓巷"],
      userPreferences: { city: "北京", budget: "medium", companion: "friends" },
    }),
  });
  const guide = llm.result ?? {};
  report.llm = {
    status: llmResponse.status,
    provider: llm.provider ?? null,
    model: llm.model ?? null,
    hasGuideSchema: Array.isArray(guide.timeline) && Array.isArray(guide.mapPoints) && Array.isArray(guide.pitfalls),
  };

  const travelAgentResponse = await fetchImpl(`${env.VITE_API_BASE_URL}/travel-agent`, {
    method: "POST",
    headers: { ...baseHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({
      text: "确认并生成攻略",
      cityId: "beijing",
      messageId: "verify-live",
      action: { type: "confirm" },
      planningState: {
        destination: "南锣鼓巷",
        partySize: "twoToThree",
        startDate: "2099-01-01",
        endDate: "2099-01-01",
        origin: "北京站",
        originPoint: { lat: 39.9042, lng: 116.427, source: "amap" },
        transportMode: "transit",
        budgetLevel: "100to300",
        preferences: ["拍照"],
        pace: "balanced",
        missingFields: [],
        confirmed: false,
        revision: 1,
      },
    }),
    signal: AbortSignal.timeout(25_000),
  });
  const travelAgentText = await travelAgentResponse.text();
  const travelAgentResultLine = travelAgentText
    .split(/\r?\n/)
    .map((line) => {
      try { return JSON.parse(line); } catch { return undefined; }
    })
    .find((line) => line?.type === "result")?.data ?? {};
  const planSession = travelAgentResultLine.planSession ?? {};
  const sourceAudit = Array.isArray(travelAgentResultLine.sourceAudit) ? travelAgentResultLine.sourceAudit : [];
  const auditIds = sourceAudit.map((item) => item.id);
  const reply = typeof travelAgentResultLine.replyMarkdown === "string" ? travelAgentResultLine.replyMarkdown : "";
  const rawEnums = ["solo", "twoToThree", "fourToFive", "sixPlus", "transit", "driving", "taxi", "walking", "under100", "100to300", "300to500", "600plus", "unlimited", "relaxed", "balanced", "packed"];
  const days = Array.isArray(travelAgentResultLine.detailedGuide?.days) ? travelAgentResultLine.detailedGuide.days : [];
  const weatherAudit = sourceAudit.find((item) => item.id === "source-weather");
  const routeAudit = sourceAudit.find((item) => item.id === "source-route");
  report.travelAgent = {
    status: travelAgentResponse.status,
    contentType: travelAgentResponse.headers.get("content-type"),
    hasResult: Boolean(travelAgentResultLine && typeof travelAgentResultLine === "object" && travelAgentResultLine.planSession),
    version: travelAgentResultLine.version ?? null,
    kind: travelAgentResultLine.kind ?? null,
    hasDetailedGuide: Boolean(travelAgentResultLine.detailedGuide),
    verificationOk: travelAgentResultLine.verification?.ok ?? null,
    hasSourceAudit: Array.isArray(travelAgentResultLine.sourceAudit) && travelAgentResultLine.sourceAudit.length > 0,
    provider: travelAgentResultLine.provider ?? null,
    model: travelAgentResultLine.model ?? null,
    generationSource: travelAgentResultLine.generationSource ?? null,
    mapState: travelAgentResultLine.mapState ?? null,
    mapReason: typeof travelAgentResultLine.mapReason === "string"
      ? travelAgentResultLine.mapReason
      : typeof travelAgentResultLine.detailedGuide?.map?.note === "string"
        ? travelAgentResultLine.detailedGuide.map.note
        : null,
    planSessionGenerationSource: planSession.generationSource ?? null,
    planSessionProvider: planSession.provider ?? null,
    planSessionModel: planSession.model ?? null,
    planSessionMapState: planSession.mapState ?? null,
    mapStateConsistent: travelAgentResultLine.mapState === planSession.mapState,
    sourceAuditIdsUnique: new Set(auditIds).size === auditIds.length,
    markdownHasRulesFallback: /规则引擎/.test(reply),
    markdownHasUnverifiedMapText: reply.includes("暂无可核验路线"),
    markdownHasRawEnum: rawEnums.some((value) => reply.includes(value)),
    weatherSource: weatherAudit?.source ?? null,
    routeSource: routeAudit?.source ?? null,
    weatherDatesFromAmap: days.every((day) => day.weather?.status !== "available" || day.weather?.source === "amap"),
  };

  return report;
};

export const hasBasicFallbackVerification = (report) => report.catalog.status === 200
  && report.catalog.curatedCount >= 99
  && report.catalog.hasNanluoguxiang
  && report.amap.status === 200
  && report.amap.providerStatus === "1"
  && report.places.status === 200
  && report.places.curatedMatchCount >= 1
  && report.places.amapPoiCount >= 1
  && report.inspiration.status === 200
  && ["serper", "serpapi", "tavily"].includes(report.inspiration.source)
  && report.inspiration.articleCount >= 1
  && report.inspiration.safeLinks
  && report.inspiration.summariesBounded
  && report.intent.status === 200
  && report.intent.schemaVersion === "planning-intent.v1"
  && report.intent.destinationQuery === "南锣鼓巷"
  && report.llm.status === 200
  && report.llm.hasGuideSchema;

const hasHonestLiveMapState = (travelAgent) => travelAgent?.mapState === "live"
  || (travelAgent?.mapState === "unavailable" && typeof travelAgent.mapReason === "string" && travelAgent.mapReason.trim().length > 0);

export const hasPassedLiveVerification = (report) => hasBasicFallbackVerification(report)
  && report.travelAgent?.status === 200
  && report.travelAgent?.hasResult === true
  && report.travelAgent?.version === "agent-turn.v2"
  && report.travelAgent?.kind === "guide"
  && report.travelAgent?.hasDetailedGuide === true
  && report.travelAgent?.verificationOk === true
  && report.travelAgent?.hasSourceAudit === true
  && report.travelAgent?.provider === "deepseek"
  && report.travelAgent?.generationSource === "ai"
  && hasHonestLiveMapState(report.travelAgent)
  // Final source contract: one consistent generation outcome everywhere.
  && report.travelAgent?.mapStateConsistent === true
  && report.travelAgent?.planSessionGenerationSource === report.travelAgent?.generationSource
  && report.travelAgent?.planSessionProvider === report.travelAgent?.provider
  && report.travelAgent?.planSessionModel === report.travelAgent?.model
  && report.travelAgent?.sourceAuditIdsUnique === true
  && report.travelAgent?.markdownHasRulesFallback === false
  && report.travelAgent?.markdownHasRawEnum === false
  && (report.travelAgent?.mapState !== "live" || report.travelAgent?.markdownHasUnverifiedMapText === false)
  && (report.travelAgent?.mapState !== "live" || report.travelAgent?.routeSource === "amap")
  && ["amap", "weather"].includes(report.travelAgent?.weatherSource ?? "")
  && report.travelAgent?.weatherDatesFromAmap === true
  && report.inspiration.providerOutcomes.some((outcome) => outcome.provider === "serper" && outcome.outcome === "success");

export const isDirectExecution = (argvEntry, moduleUrl) => {
  if (!argvEntry) return false;
  const modulePath = fileURLToPath(moduleUrl);
  const projectRoot = resolve(dirname(modulePath), "..");
  return resolve(argvEntry) === modulePath || resolve(projectRoot, argvEntry) === modulePath;
};

if (isDirectExecution(process.argv[1], import.meta.url)) {
  try {
    const report = await createLiveVerificationReport({ env: readLocalPublicEnv() });
    console.log(JSON.stringify({
      ...report,
      verification: {
        basicFallbackReady: hasBasicFallbackVerification(report),
        serperProviderVerified: report.inspiration.providerOutcomes.some((outcome) => outcome.provider === "serper" && outcome.outcome === "success"),
        fullProviderReady: hasPassedLiveVerification(report),
      },
    }, null, 2));
    if (!hasPassedLiveVerification(report)) process.exitCode = 1;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
      console.error("Live verification blocked: public runtime configuration is missing (.env.local or TRAVEL_ENV_FILE).");
      process.exitCode = 2;
    } else {
      throw error;
    }
  }
}
