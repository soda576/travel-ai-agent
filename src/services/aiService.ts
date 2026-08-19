import type { AiGuideResult, AiProvider, AiProxyResponse } from "../types/ai";
import type { Place } from "../types/place";
import type { RouteOption } from "../types/route";
import type { WeatherInfo } from "../types/weather";
import { supabaseFunctionHeaders } from "./supabaseClient";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
const provider = (import.meta.env.VITE_LLM_PROVIDER as AiProvider | undefined) ?? "deepseek";

const isTimeline = (value: unknown): value is AiGuideResult["timeline"] =>
  Array.isArray(value) &&
  value.every((item) =>
    item &&
    typeof item === "object" &&
    typeof (item as { time?: unknown }).time === "string" &&
    typeof (item as { title?: unknown }).title === "string" &&
    typeof (item as { description?: unknown }).description === "string",
  );

const validateGuide = (value: unknown, allowedPlaceNames: string[]): AiGuideResult => {
  const result = value as Partial<AiGuideResult>;
  if (!result || typeof result !== "object") throw new Error("AI 返回为空");
  if (!isTimeline(result.timeline)) throw new Error("AI 时间轴格式不正确");
  if (!Array.isArray(result.mapPoints) || !Array.isArray(result.pitfalls)) throw new Error("AI 攻略结构不完整");
  const allowed = new Set(allowedPlaceNames.filter(Boolean));
  for (const point of result.mapPoints) {
    if (allowed.size && point.placeName && !allowed.has(point.placeName) && !/附近|咖啡|餐厅|休息|返程/.test(point.placeName)) {
      throw new Error(`AI 使用了未确认地点：${point.placeName}`);
    }
  }
  return {
    summary: result.summary ?? "",
    recommendationReason: result.recommendationReason ?? "",
    todayFit: result.todayFit ?? "",
    timeline: result.timeline,
    mapPoints: result.mapPoints,
    pitfalls: result.pitfalls,
    secondStopName: result.secondStopName,
    budgetText: result.budgetText ?? "",
    weatherAdvice: result.weatherAdvice ?? "",
    sourceNotes: result.sourceNotes ?? [],
  };
};

export const aiService = {
  isConfigured(): boolean {
    return Boolean(apiBaseUrl);
  },
  async generateGuide(input: {
    place: Place;
    nearbyPlaces: Place[];
    weather: WeatherInfo;
    routeOptions: RouteOption[];
    origin: string;
    date: string;
    companion: string;
    budgetLevel: string;
    preferences: string[];
    inspirationText?: string;
  }): Promise<AiGuideResult | undefined> {
    if (!apiBaseUrl) return undefined;
    const allowedPlaceNames = [input.place.name, ...input.nearbyPlaces.map((place) => place.name)];
    try {
      const response = await fetch(`${apiBaseUrl}/llm-proxy`, {
        method: "POST",
        headers: { ...supabaseFunctionHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "guide",
          provider,
          place: {
            id: input.place.id,
            name: input.place.name,
            district: input.place.district,
            tags: input.place.tags,
            categories: input.place.categories,
            recommendation: input.place.recommendation,
            nearbyPlaceNames: input.nearbyPlaces.map((place) => place.name),
          },
          weather: input.weather,
          routeOptions: input.routeOptions,
          userPreferences: {
            origin: input.origin,
            date: input.date,
            companion: input.companion,
            budgetLevel: input.budgetLevel,
            preferences: input.preferences,
          },
          inspirationText: input.inspirationText,
          allowedPlaceNames,
        }),
      });
      if (!response.ok) return undefined;
      const data = (await response.json()) as AiProxyResponse | { error?: string; fallback?: boolean };
      if (!("result" in data)) return undefined;
      return validateGuide(data.result, allowedPlaceNames);
    } catch {
      return undefined;
    }
  },
};
