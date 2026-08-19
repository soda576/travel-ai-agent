import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { planningIntentSchemaInstruction } from "./intent.ts";
import { getPlanningIntentText, resolvePlanningIntentCityId, resolvePlanningIntentDecision } from "./planning-intent-proxy.ts";
import { detailedGuideSchemaInstruction, normalizeDetailedGuide } from "./detailed-guide-contract.ts";
import { corsHeaders } from "../_shared/cors.ts";

type Action = "guide" | "recommend" | "import-inspiration" | "planning-intent" | "detailed-guide";

type PlaceContext = {
  id: string;
  name: string;
  district?: string;
  tags?: string[];
  categories?: string[];
  recommendation?: string;
  nearbyPlaceNames?: string[];
};

type GuideRequest = {
  action: Action;
  provider?: "deepseek" | "openai" | "qwen";
  place?: PlaceContext;
  places?: PlaceContext[];
  weather?: unknown;
  routeOptions?: unknown[];
  userPreferences?: Record<string, unknown>;
  inspirationText?: string;
  allowedPlaceNames?: string[];
  intentText?: string;
  cityId?: string;
  guideInput?: Record<string, unknown>;
};

const providerConfig = (provider: string) => {
  if (provider === "openai") {
    return {
      key: Deno.env.get("OPENAI_API_KEY"),
      baseUrl: "https://api.openai.com/v1/chat/completions",
      model: Deno.env.get("OPENAI_MODEL") ?? "gpt-4.1-mini",
    };
  }
  if (provider === "qwen") {
    return {
      key: Deno.env.get("QWEN_API_KEY"),
      baseUrl: Deno.env.get("QWEN_BASE_URL") ?? "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
      model: Deno.env.get("QWEN_MODEL") ?? "qwen-plus",
    };
  }
  return {
    key: Deno.env.get("DEEPSEEK_API_KEY"),
    baseUrl: "https://api.deepseek.com/chat/completions",
    model: Deno.env.get("DEEPSEEK_MODEL") ?? "deepseek-chat",
  };
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const supabaseAdmin = () => {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return undefined;
  return createClient(url, key);
};

const logGuideRun = async (payload: {
  placeId?: string;
  provider: string;
  model: string;
  inputContext: unknown;
  output?: unknown;
  status: "success" | "fallback" | "failed";
  errorMessage?: string;
  usage?: { prompt_tokens?: number; completion_tokens?: number } | null;
}) => {
  const client = supabaseAdmin();
  if (!client) return;
  await client.from("guide_runs").insert({
    user_id: null,
    place_id: payload.placeId,
    provider: payload.provider,
    model: payload.model,
    input_context: payload.inputContext,
    output: payload.output,
    status: payload.status,
    error_message: payload.errorMessage,
    prompt_tokens: payload.usage?.prompt_tokens,
    completion_tokens: payload.usage?.completion_tokens,
  });
};

const systemPrompt = `你是「去哪玩？」的本地周末玩乐攻略助手。
你只能基于输入的地点库、高德路线/天气、用户主动提供的灵感文本生成攻略。
不要编造不存在的地点、票价、营业时间或外部平台内容。
输出必须是 JSON，不要 Markdown。`;

const schemaInstruction = `返回 JSON:
{
  "summary": "一句话推荐",
  "recommendationReason": "推荐理由",
  "todayFit": "今天是否适合",
  "timeline": [{"time":"13:00","title":"...","description":"...","icon":"MapPin"}],
  "mapPoints": [{"label":"第一站","placeName":"...","note":"..."}],
  "pitfalls": ["..."],
  "secondStopName": "...",
  "budgetText": "...",
  "weatherAdvice": "...",
  "sourceNotes": ["只说明使用了哪些输入，不要声称抓取小红书"]
}`;

const safeParseJson = (text: string) => {
  const cleaned = text.trim().replace(/^```json/i, "").replace(/^```/, "").replace(/```$/, "").trim();
  return JSON.parse(cleaned);
};

const canonicalPlaceName = (value: string) => value
  .trim()
  .replace(/\s+/g, "")
  .replace(/[·•]/g, "")
  .replace(/[（(][^）)]*[）)]$/g, "")
  .toLowerCase();

const validateGuide = (value: Record<string, unknown>, allowedPlaceNames: string[]) => {
  if (!Array.isArray(value.timeline) || !Array.isArray(value.mapPoints) || !Array.isArray(value.pitfalls)) {
    throw new Error("LLM output schema validation failed");
  }
  const names = new Set(allowedPlaceNames.filter(Boolean).map(canonicalPlaceName));
  if (names.size) {
    for (const point of value.mapPoints as Array<{ placeName?: string }>) {
      const placeName = typeof point.placeName === "string" ? point.placeName : "";
      if (placeName && !names.has(canonicalPlaceName(placeName)) && !/咖啡|餐厅|附近|休息|返程/.test(placeName)) {
        throw new Error(`LLM output used place outside allowlist: ${point.placeName}`);
      }
    }
  }
  return value;
};

const validateDetailedGuide = (value: Record<string, unknown>, allowedPlaceNames: string[]) => {
  const requiredArrays = ["reservationChecklist", "days", "diningAreaAdvice", "budgetBreakdown", "alternatives", "pitfalls", "sourceAudit"];
  if (value.schemaVersion !== "detailed-guide.v1" || typeof value.overview !== "string" || !requiredArrays.every((key) => Array.isArray(value[key])) || !value.confirmedInputs || !value.map) {
    throw new Error("Detailed guide schema validation failed");
  }
  const names = new Set(allowedPlaceNames.filter(Boolean).map(canonicalPlaceName));
  for (const day of value.days as Array<Record<string, unknown>>) {
    for (const segment of (Array.isArray(day.segments) ? day.segments : []) as Array<Record<string, unknown>>) {
      const placeName = typeof segment.placeName === "string" ? segment.placeName : "";
      if (placeName && names.size && !names.has(canonicalPlaceName(placeName))) throw new Error(`Detailed guide used place outside allowlist: ${placeName}`);
    }
  }
  return value;
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let body: GuideRequest | undefined;
  try {
    body = (await request.json()) as GuideRequest;
    const provider = body.provider ?? (Deno.env.get("LLM_PROVIDER") as GuideRequest["provider"]) ?? "deepseek";
    const config = providerConfig(provider);
    const isPlanningIntent = body.action === "planning-intent";
    if (isPlanningIntent && !getPlanningIntentText(body)) return json({ error: "intentText is required" }, 400);

    if (!config.key) {
      await logGuideRun({
        placeId: body.place?.id,
        provider,
        model: config.model,
        inputContext: body,
        status: "fallback",
        errorMessage: `${provider} API key is not configured`,
      });
      if (isPlanningIntent) {
        const decision = resolvePlanningIntentDecision(body, { type: "missing-key", error: `${provider} API key is not configured` });
        return json({ provider, model: config.model, ...decision.body }, decision.status);
      }
      return json({ error: `${provider} API key is not configured`, fallback: true }, 501);
    }

    const allowedPlaceNames = body.allowedPlaceNames ?? [
      body.place?.name,
      ...(body.place?.nearbyPlaceNames ?? []),
      ...(body.places ?? []).map((place) => place.name),
    ].filter(Boolean) as string[];

    const response = await fetch(config.baseUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.key}`,
      },
      body: JSON.stringify({
        model: config.model,
        temperature: 0.35,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: JSON.stringify({
              action: body.action,
              schemaInstruction: isPlanningIntent ? planningIntentSchemaInstruction : body.action === "detailed-guide" ? detailedGuideSchemaInstruction : schemaInstruction,
              ...(isPlanningIntent ? {
                intentText: getPlanningIntentText(body),
                cityId: resolvePlanningIntentCityId(body),
              } : {}),
              place: body.place,
              places: body.places,
              weather: body.weather,
              routeOptions: body.routeOptions,
              userPreferences: body.userPreferences,
              inspirationText: body.inspirationText?.slice(0, 4000),
              allowedPlaceNames,
              guideInput: body.guideInput,
            }),
          },
        ],
      }),
    });

    const raw = await response.json();
    if (!response.ok) {
      await logGuideRun({
        placeId: body.place?.id,
        provider,
        model: config.model,
        inputContext: body,
        status: "failed",
        errorMessage: raw.error?.message ?? "LLM request failed",
      });
      if (isPlanningIntent) {
        const decision = resolvePlanningIntentDecision(body, { type: "upstream-failure", error: raw.error?.message ?? "LLM request failed" });
        return json({ provider, model: config.model, ...decision.body }, decision.status);
      }
      return json({ error: raw.error?.message ?? "LLM request failed", raw }, response.status);
    }
    const content = raw.choices?.[0]?.message?.content;
    if (!content) {
      if (isPlanningIntent) {
        const decision = resolvePlanningIntentDecision(body, { type: "upstream-failure", error: "LLM returned empty content" });
        return json({ provider, model: config.model, ...decision.body }, decision.status);
      }
      return json({ error: "LLM returned empty content" }, 502);
    }
    if (isPlanningIntent) {
      const decision = resolvePlanningIntentDecision(body, { type: "content", content });
      await logGuideRun({
        placeId: body.place?.id,
        provider,
        model: config.model,
        inputContext: body,
        output: decision.body.result,
        status: decision.body.fallback ? "fallback" : "success",
        errorMessage: decision.body.error,
        usage: raw.usage ?? null,
      });
      return json({ provider, model: config.model, ...decision.body, usage: raw.usage ?? null }, decision.status);
    }
    const parsed = body.action === "detailed-guide"
      ? validateDetailedGuide(normalizeDetailedGuide(safeParseJson(content), body.guideInput), allowedPlaceNames)
      : validateGuide(safeParseJson(content), allowedPlaceNames);
    await logGuideRun({
      placeId: body.place?.id,
      provider,
      model: config.model,
      inputContext: body,
      output: parsed,
      status: "success",
      usage: raw.usage ?? null,
    });

    return json({
      provider,
      model: config.model,
      schemaVersion: body.action === "detailed-guide" ? "detailed-guide.v1" : "guide.v1",
      result: parsed,
      usage: raw.usage ?? null,
    });
  } catch (error) {
    if (body?.action === "planning-intent" && getPlanningIntentText(body)) {
      const provider = body.provider ?? (Deno.env.get("LLM_PROVIDER") as GuideRequest["provider"]) ?? "deepseek";
      const decision = resolvePlanningIntentDecision(body, {
        type: "upstream-failure",
        error: error instanceof Error ? error.message : "LLM proxy failed",
      });
      return json({ provider, model: providerConfig(provider).model, ...decision.body }, decision.status);
    }
    return json({ error: error instanceof Error ? error.message : "LLM proxy failed" }, 500);
  }
});
