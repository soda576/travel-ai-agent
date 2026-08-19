// Supabase Edge Function: travel-agent
// Endpoint: POST /functions/v1/travel-agent
// The browser calls this single entry point. Provider keys stay inside llm-proxy.

import { corsHeaders } from "../_shared/cors.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { orchestrateProgressiveTurnWithServices } from "./orchestrator.ts";
import type { TravelAgentInput } from "./contracts.ts";
import { researchTravelPlan } from "./research-agent.ts";
import { verifyDestination } from "./place-verification-agent.ts";
import { runWeatherAndRouteAgent } from "./weather-route-agent.ts";

type AgentInput = TravelAgentInput;

type PlaceCandidate = {
  id: string;
  name: string;
  address?: string;
  district?: string;
  lat?: number;
  lng?: number;
  source: "curated" | "amap" | "osm";
  curationStatus?: string;
  recommendation?: string;
  estimatedCostText?: string;
  nearbyPlaceNames?: string[];
};

type GeoPoint = {
  lat: number;
  lng: number;
  label?: string;
  source: "amap";
};

type RouteOption = {
  id: string;
  mode: "subway" | "taxi" | "driving" | "walking";
  title: string;
  durationMinutes: number;
  costText: string;
  detail: string;
  distanceMeters?: number;
  source: "amap";
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});

const text = (value: unknown, max = 120) => typeof value === "string" ? value.trim().slice(0, max) : "";
const compact = (value: string) => value.replace(/\s+/g, "").toLowerCase();

const cityNameFor = (cityId: string) => ({
  beijing: "北京",
  shanghai: "上海",
  guangzhou: "广州",
  shenzhen: "深圳",
  chengdu: "成都",
  hangzhou: "杭州",
  nanjing: "南京",
  chongqing: "重庆",
  xian: "西安",
}[cityId] ?? cityId);

const destinationSearchQuery = (value: string, cityId: string) => {
  const cityName = cityNameFor(cityId);
  const firstClause = value.split(/[，,。；;]/)[0] ?? value;
  const cleaned = firstClause
    .replace(cityName, "")
    .replace(/周末|半日游|一日游|两日游|三日游|攻略|路线|预算\s*\d+(?:\.\d+)?\s*元?|想要真实路线和地图|亲子|朋友|情侣|雨天/g, "")
    .trim();
  return cleaned || value;
};

const provider = () => Deno.env.get("LLM_PROVIDER") ?? "deepseek";
const model = () => Deno.env.get("DEEPSEEK_MODEL") ?? "deepseek-chat";

const functionHeaders = () => {
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY");
  return key
    ? { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }
    : { "Content-Type": "application/json" };
};

const functionUrl = (name: string, query = "") => {
  const base = Deno.env.get("SUPABASE_URL");
  return base ? `${base.replace(/\/$/, "")}/functions/v1/${name}${query}` : undefined;
};

const callFunction = async (name: string, init: RequestInit = {}, query = "", timeoutMs = 12_000) => {
  const url = functionUrl(name, query);
  if (!url) return undefined;
  try {
    const response = await fetch(url, {
      ...init,
      headers: { ...functionHeaders(), ...(init.headers ?? {}) },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const body = await response.json().catch(() => ({}));
    return { response, body };
  } catch {
    return undefined;
  }
};

const searchForResearch = async (query: string, placeName: string) => {
  const result = await callFunction("inspiration-search", {
    method: "POST",
    body: JSON.stringify({ query, placeName }),
  });
  return result?.response.ok ? result.body : {
    source: "fallback" as const,
    providers: [],
    articles: [],
    providerOutcomes: [],
    fallbackReason: result ? `inspiration-search-http-${result.response.status}` : "inspiration-search-unreachable",
  };
};

const callPlacesGateway = async (kind: "places" | "geocode", params: Record<string, string>) => {
  if (kind === "places") {
    const query = new URLSearchParams({ q: params.q ?? "", cityId: params.cityId ?? "beijing" });
    const result = await callFunction("places-search", {}, `?${query.toString()}`);
    return { ok: Boolean(result?.response.ok), body: result?.body ?? {} };
  }
  const query = new URLSearchParams({ kind: "geocode", address: params.address ?? "", city: params.city ?? "北京" });
  const result = await callFunction("amap-proxy", {}, `?${query.toString()}`);
  return { ok: Boolean(result?.response.ok), body: result?.body ?? {} };
};

const callAmapGateway = async (kind: "weather" | "route", params: Record<string, string>) => {
  const query = new URLSearchParams({ kind, ...params });
  const result = await callFunction("amap-proxy", {}, `?${query.toString()}`);
  return { ok: Boolean(result?.response.ok), body: result?.body ?? {} };
};

const writeGuideThroughLlm = async (guideInput: Record<string, unknown>) => {
  const result = await callFunction("llm-proxy", {
    method: "POST",
    body: JSON.stringify({
      action: "detailed-guide",
      provider: provider(),
      guideInput,
    }),
  }, "", 45_000);
  if (!result?.response.ok || !result.body?.result) return undefined;
  return { result: result.body.result, provider: result.body.provider, model: result.body.model };
};

const persistGuideRun = async (request: Request, input: AgentInput, result: unknown) => {
  const value = result as {
    version?: string;
    kind?: string;
    provider?: string;
    model?: string;
    planSession?: unknown;
    detailedGuide?: unknown;
    evidence?: unknown;
    verification?: unknown;
    planningState?: unknown;
  };
  if (value.version !== "agent-turn.v2" || value.kind !== "guide") return;
  const url = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authorization = request.headers.get("Authorization");
  if (!url || !serviceRoleKey || !authorization) return;
  try {
    const client = createClient(url, serviceRoleKey);
    const token = authorization.replace(/^Bearer\s+/i, "");
    const { data } = await client.auth.getUser(token);
    if (!data.user) return;
    await client.from("guide_runs").insert({
      user_id: data.user.id,
      place_id: typeof value.planSession === "object" && value.planSession ? (value.planSession as { selectedPlaceIds?: string[] }).selectedPlaceIds?.[0] ?? null : null,
      provider: value.provider ?? "rules",
      model: value.model ?? "unknown",
      schema_version: "detailed-guide.v1",
      input_context: { planningState: value.planningState },
      output: value.detailedGuide ?? value.planSession ?? null,
      status: value.verification && (value.verification as { ok?: boolean }).ok === false ? "fallback" : "success",
      evidence: value.evidence ?? [],
      verification: value.verification ?? null,
      planning_state: value.planningState ?? null,
    });
  } catch {
    // Guide delivery remains usable when persistence is temporarily unavailable.
  }
};

const sourceAuditFor = (candidate: PlaceCandidate | undefined, destination: string) => [
  {
    id: "source-user-intent",
    label: destination,
    source: "user",
    status: "ready",
    detail: "来自用户本次输入，未将未核验内容伪装成精选地点。",
  },
  ...(candidate ? [{
    id: `source-${candidate.id}`,
    label: candidate.name,
    source: candidate.source,
    status: candidate.source === "curated" ? "ready" : "fallback",
    detail: candidate.source === "curated"
      ? "人工复核精选地点。"
      : candidate.source === "amap" ? "来自高德 POI 候选，仍需人工复核。" : "来自 OpenStreetMap 开放候选，仍需人工复核。",
  }] : [{
    id: "source-unresolved-destination",
    label: destination,
    source: "user",
    status: "fallback",
    detail: "未找到可核验 POI，保留用户目的地，不替换成其他地点。",
  }]),
];

const findCandidate = (query: string, body: Record<string, unknown>): PlaceCandidate | undefined => {
  const data = body as { curated?: Array<Record<string, unknown>>; pois?: Array<Record<string, unknown>> };
  const candidates: PlaceCandidate[] = [
    ...(data.curated ?? []).flatMap((place) => {
      const name = text(place.name);
      return name ? [{
        id: text(place.id) || `curated-${name}`,
        name,
        address: text(place.address),
        district: text(place.district),
        lat: Number.isFinite(Number(place.lat)) ? Number(place.lat) : undefined,
        lng: Number.isFinite(Number(place.lng)) ? Number(place.lng) : undefined,
        source: "curated" as const,
        curationStatus: text(place.curation_status),
        recommendation: text(place.recommendation, 300),
        estimatedCostText: text(place.estimated_cost_text, 120),
        nearbyPlaceNames: Array.isArray(place.nearby_place_names)
          ? place.nearby_place_names.filter((name): name is string => typeof name === "string")
          : [],
      }] : [];
    }),
    ...(data.pois ?? []).flatMap((poi) => {
      const name = text(poi.name);
      const location = text(poi.location).split(",").map(Number);
      return name ? [{
        id: `amap-${text(poi.id) || name}`,
        name,
        address: text(poi.address) || name,
        district: text(poi.adname),
        lat: Number.isFinite(location[1]) ? location[1] : undefined,
        lng: Number.isFinite(location[0]) ? location[0] : undefined,
        source: "amap" as const,
        curationStatus: "amapCandidate",
        recommendation: "来自高德 POI 候选，正式推荐前需要复核。",
        estimatedCostText: "以现场或官方信息为准",
        nearbyPlaceNames: [],
      }] : [];
    }),
  ];
  const normalizedQuery = compact(query);
  return candidates.find((candidate) => compact(candidate.name) === normalizedQuery)
    ?? candidates.find((candidate) => compact(candidate.name).includes(normalizedQuery) || normalizedQuery.includes(compact(candidate.name)));
};

const geocode = async (address: string, cityId: string): Promise<GeoPoint | undefined> => {
  if (!address) return undefined;
  const result = await callFunction("amap-proxy", {}, `?kind=geocode&address=${encodeURIComponent(address)}&city=${encodeURIComponent(cityNameFor(cityId))}`);
  const location = text(result?.body?.geocodes?.[0]?.location);
  const [lng, lat] = location.split(",").map(Number);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
  return { lat, lng, label: text(result?.body?.geocodes?.[0]?.formatted_address) || address, source: "amap" };
};

const route = async (origin: GeoPoint, destination: GeoPoint, cityId: string): Promise<RouteOption[]> => {
  const modes: Array<{ mode: string; path: string; title: string; id: string }> = [
    { mode: "transit", path: "transit", title: "公共交通", id: "subway" },
    { mode: "driving", path: "driving", title: "打车/驾车", id: "taxi" },
    { mode: "walking", path: "walking", title: "步行", id: "walking" },
  ];
  const options = await Promise.all(modes.map(async (item): Promise<RouteOption | undefined> => {
    const result = await callFunction(
      "amap-proxy",
      {},
      `?kind=route&mode=${item.mode}&origin=${origin.lng},${origin.lat}&destination=${destination.lng},${destination.lat}&city=${encodeURIComponent(cityNameFor(cityId))}`,
    );
    const data = result?.body?.route;
    const path = item.mode === "transit" ? data?.transits?.[0] : data?.paths?.[0];
    if (!path) return undefined;
    const duration = Number(path.duration);
    const distance = Number(path.distance);
    return {
      id: item.id,
      mode: item.mode === "transit" ? "subway" : item.mode === "driving" ? "taxi" : "walking",
      title: item.title,
      durationMinutes: Number.isFinite(duration) ? Math.round(duration / 60) : 0,
      costText: item.mode === "transit" && path.cost ? `约 ${path.cost} 元` : item.mode === "driving" && data?.taxi_cost ? `约 ${data.taxi_cost} 元` : item.mode === "walking" ? "免费" : "以实时路况为准",
      detail: "路线来自高德代理，出发前请再次确认实时换乘与路况。",
      ...(Number.isFinite(distance) ? { distanceMeters: distance } : {}),
      source: "amap",
    };
  }));
  return options.filter((option): option is RouteOption => Boolean(option));
};

const rulesIntent = (input: string) => ({
  destinationQuery: input,
  companion: "大众",
  budgetLevel: "待确认",
  preferences: [],
  missingFields: ["date", "companion", "budgetLevel"],
  confidence: 0,
});

const safeTimeline = (value: unknown, destination: string) => {
  if (!Array.isArray(value)) return [
    { time: "09:30", title: `到达 ${destination}`, description: "先确认开放时间与入场要求，再开始游览。", icon: "map-pin" },
    { time: "12:30", title: "午餐与休息", description: "根据现场实际情况选择附近餐饮，不写入未核验商户。", icon: "utensils" },
  ];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const time = text(row.time, 20);
    const title = text(row.title, 100);
    const description = text(row.description, 300);
    return time && title && description ? [{ time, title, description, icon: text(row.icon, 30) || "map-pin" }] : [];
  }).slice(0, 12);
};

const buildRulesResult = (input: string, cityId: string, candidate?: PlaceCandidate, reason = "LLM 未返回可核验结构化结果") => {
  const destination = candidate?.name || input;
  const sourceAudit = sourceAuditFor(candidate, destination);
  const planSession = {
    id: `ps-${crypto.randomUUID()}`,
    cityId,
    destination,
    origin: "未提供",
    date: new Date().toISOString().slice(0, 10),
    companion: "大众",
    budgetLevel: "待确认",
    mode: "search",
    theme: "周末探索",
    candidatePlaceNames: candidate ? [candidate.name] : [],
    selectedPlaceIds: candidate ? [candidate.id] : [],
    summary: candidate?.recommendation || `保留用户目的地“${input}”，等待进一步核验。`,
    weatherAdvice: "未取得实时天气，出发前请再次确认天气服务。",
    budgetText: candidate?.estimatedCostText || "预算待地点核验后确认，不输出未核验金额。",
    timeline: safeTimeline(undefined, destination),
    transportOptions: [],
    sourceAudit,
    generatedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    persistence: "local",
    generationSource: "rules",
    provider: "rules",
    model: "deterministic-rules-v1",
    mapState: "unavailable",
  };
  return {
    provider: "rules",
    model: "deterministic-rules-v1",
    generationSource: "rules",
    mapState: "unavailable",
    replyMarkdown: `### 🗺️ ${destination} 周末出行方案\n\n**生成来源**：规则引擎（rules）\n\n**降级原因**：${reason}\n\n${planSession.summary}\n\n#### 🕒 推荐时间轴\n${planSession.timeline.map((item) => `- **${item.time}** ${item.title} — ${item.description}`).join("\n")}\n\n📌 *当前没有可核验路线坐标，不会把估算坐标发送给高德地图。*`,
    planSession,
    sourceAudit,
    suggestedTitle: destination,
  };
};

const buildAgentResult = async (input: AgentInput) => {
  const rawText = text(input.text, 1000);
  const cityId = text(input.cityId, 40) || "beijing";
  const fallback = buildRulesResult(rawText, cityId);
  const intentCall = await callFunction("llm-proxy", {
    method: "POST",
    body: JSON.stringify({ action: "planning-intent", provider: provider(), intentText: rawText, cityId }),
  });
  const intent = intentCall?.response.ok && intentCall.body?.result
    ? intentCall.body.result as Record<string, unknown>
    : rulesIntent(rawText);
  const destinationQuery = text(intent.destinationQuery) || rawText;
  const placeSearchQuery = destinationSearchQuery(destinationQuery, cityId);
  const placesCall = await callFunction(
    "places-search",
    {},
    `?q=${encodeURIComponent(placeSearchQuery)}&cityId=${encodeURIComponent(cityId)}`,
  );
  const candidate = placesCall?.response.ok ? findCandidate(placeSearchQuery, placesCall.body) : undefined;
  const originMatch = rawText.match(/(?:出发地|从)\s*[：:]?\s*([^，,。；;\s]{2,30})(?:出发|到|去)?/);
  const [destinationPoint, originPoint] = await Promise.all([
    geocode(candidate?.address || destinationQuery, cityId),
    originMatch?.[1] ? geocode(originMatch[1], cityId) : Promise.resolve(undefined),
  ]);
  const routeOptions = originPoint && destinationPoint ? await route(originPoint, destinationPoint, cityId) : [];

  const allowedPlaceNames = [candidate?.name, ...(candidate?.nearbyPlaceNames ?? [])].filter(Boolean);
  const guideCall = candidate
    ? await callFunction("llm-proxy", {
        method: "POST",
        body: JSON.stringify({
          action: "guide",
          provider: provider(),
          place: {
            id: candidate.id,
            name: candidate.name,
            district: candidate.district,
            recommendation: candidate.recommendation,
            nearbyPlaceNames: candidate.nearbyPlaceNames ?? [],
          },
          allowedPlaceNames,
          routeOptions,
          userPreferences: { cityId, prompt: rawText },
        }),
      },
    )
    : undefined;
  const aiResult = guideCall?.response.ok && guideCall.body?.result && !guideCall.body?.fallback
    ? guideCall.body.result as Record<string, unknown>
    : undefined;
  const sourceAudit = sourceAuditFor(candidate, candidate?.name || destinationQuery);
  sourceAudit.push({
    id: "source-llm",
    label: "攻略生成",
    source: aiResult ? "llm" : "rules",
    status: aiResult ? "ready" : "fallback",
    detail: aiResult ? `${guideCall?.body?.provider ?? provider()} 结构化输出已通过代理校验。` : "LLM 不可用或返回异常，使用规则引擎。",
  });
  if (routeOptions.length) sourceAudit.push({ id: "source-route", label: "路线", source: "amap", status: "ready", detail: "路线来自高德代理。" });
  const generationSource = aiResult ? "ai" : "rules";
  const currentModel = aiResult ? text(guideCall?.body?.model, 80) || model() : "deterministic-rules-v1";
  const currentProvider = aiResult ? text(guideCall?.body?.provider, 40) || provider() : "rules";
  const mapState = originPoint && destinationPoint && routeOptions.length ? "live" : originPoint || destinationPoint ? "estimated" : "unavailable";
  const destination = candidate?.name || destinationQuery;
  const planSession = {
    ...fallback.planSession,
    destination,
    candidatePlaceNames: candidate ? [candidate.name, ...(candidate.nearbyPlaceNames ?? [])] : [],
    selectedPlaceIds: candidate ? [candidate.id] : [],
    summary: text(aiResult?.summary, 500) || candidate?.recommendation || fallback.planSession.summary,
    weatherAdvice: text(aiResult?.weatherAdvice, 300) || fallback.planSession.weatherAdvice,
    budgetText: candidate?.estimatedCostText || fallback.planSession.budgetText,
    timeline: safeTimeline(aiResult?.timeline, destination),
    transportOptions: routeOptions,
    sourceAudit,
    generationSource,
    provider: currentProvider,
    model: currentModel,
    mapState,
    ...(originPoint ? { originPoint } : {}),
    ...(destinationPoint ? { destinationPoint } : {}),
  };
  return {
    provider: currentProvider,
    model: currentModel,
    generationSource,
    mapState,
    replyMarkdown: `### 🗺️ ${destination} 周末出行方案\n\n**生成来源**：${generationSource === "ai" ? `${currentProvider} / ${currentModel}` : "规则引擎（rules）"}\n\n${planSession.summary}\n\n#### 🕒 推荐时间轴\n${planSession.timeline.map((item) => `- **${item.time}** ${item.title} — ${item.description}`).join("\n")}\n\n📌 *地图状态：${mapState === "live" ? "高德实时路线" : mapState === "estimated" ? "已有部分真实定位，路线尚未完整核验" : "暂无可核验路线坐标"}。*`,
    planSession,
    sourceAudit,
    suggestedTitle: destination,
  };
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let input: AgentInput;
  try {
    input = await request.json() as AgentInput;
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const rawText = text(input.text, 1000);
  if (!rawText && !input.action) return json({ error: "Invalid text prompt" }, 400);

  const runId = `edge-run-${crypto.randomUUID()}`;
  const startedAt = new Date().toISOString();
  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      const enqueue = (payload: unknown) => controller.enqueue(encoder.encode(JSON.stringify(payload) + "\n"));
      // Clarification actions are handled by the typed requirement state machine.
      // Do not expose a guide-generation trace until the final confirm action.
      if (!input.action) {
        enqueue({
          type: "event",
          data: {
            id: `evt-${runId}-0`,
            runId,
            sequence: 0,
            stage: "understanding",
            label: "连接 Travel Agent",
            detail: "服务入口已接通，正在解析地点、时间和预算…",
            source: provider(),
            status: "running",
            startedAt,
          },
        });
      }

      try {
        const result = input.action
          ? await orchestrateProgressiveTurnWithServices(input, {
              research: (state) => researchTravelPlan(state, searchForResearch),
              verifyPlace: (state) => verifyDestination(state, text(input.cityId, 40) || "beijing", callPlacesGateway),
              weatherRoute: (state, destinationPoint) => runWeatherAndRouteAgent(state, destinationPoint, text(input.cityId, 40) || "beijing", callAmapGateway),
              writeGuide: (guideInput) => writeGuideThroughLlm(guideInput as unknown as Record<string, unknown>),
            })
          : await buildAgentResult(input);
        await persistGuideRun(request, input, result);
        const now = new Date().toISOString();
        const guideGeneration = result.version !== "agent-turn.v2" || result.kind === "guide";
        const stages = guideGeneration
          ? [
              ["understanding", "理解需求", "planning-intent", result.generationSource === "ai" ? result.provider : "rules"],
              ["planning", "制订计划", "travel-agent", result.generationSource === "ai" ? result.model : "deterministic-rules-v1"],
              ["tool", "检索地点与地图", "places-search / amap-proxy", result.mapState === "live" ? "amap" : "rules"],
              ["verifying", "核验来源", "source-audit", "curated/amap/osm/user"],
              ["composing", "生成结构化攻略", "llm-proxy / rules", result.generationSource === "ai" ? result.provider : "rules"],
            ]
          : [];
        const events = stages.map(([stage, label, toolName, source], index) => ({
          id: `evt-${runId}-${index + 1}`,
          runId,
          sequence: index + 1,
          stage,
          label,
          detail: stage === "composing" && result.generationSource === "rules" ? "已明确标记规则降级" : undefined,
          toolName,
          source,
          status: result.generationSource === "rules" && stage === "composing" ? "fallback" : "ready",
          startedAt,
          completedAt: now,
        }));
        const payload = guideGeneration
          ? { ...result, events, provider: result.provider, model: result.model, generationSource: result.generationSource, mapState: result.mapState }
          : result;
        for (const event of events) enqueue({ type: "event", data: event });
        enqueue({ type: "result", data: payload });
      } catch (error) {
        const reason = error instanceof Error ? error.message : "travel-agent failed";
        if (!input.action || input.action.type === "confirm") {
          enqueue({
            type: "event",
            data: {
              id: `evt-${runId}-fallback`,
              runId,
              sequence: 1,
              stage: "verifying",
              label: "使用规则降级",
              detail: `服务响应异常：${reason}`,
              source: "rules",
              status: "fallback",
              startedAt,
              completedAt: new Date().toISOString(),
            },
          });
          enqueue({ type: "result", data: buildRulesResult(rawText, text(input.cityId, 40) || "beijing", undefined, `travel-agent 服务异常：${reason}`) });
        } else {
          const localResult = await orchestrateProgressiveTurnWithServices(input);
          enqueue({ type: "result", data: localResult });
        }
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { ...corsHeaders, "Content-Type": "application/x-ndjson", "Cache-Control": "no-cache" } });
});
