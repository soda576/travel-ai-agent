import type { InspirationArticle } from "../types/inspirationSearch";
import { placeService } from "./placeService";
import { supabaseFunctionHeaders } from "./supabaseClient";

type SearchPayload = {
  query: string;
  cityId: string;
  placeName?: string;
};

const tones: InspirationArticle["imageTone"][] = ["mint", "water", "paper", "peach", "sky"];

const localMock = ({ query, cityId, placeName }: SearchPayload): InspirationArticle[] => {
  const places = placeService.searchPlaces(placeName || query, cityId).slice(0, 4);
  const fallback = placeService.listPlaces(cityId).slice(0, 4);
  return (places.length ? places : fallback).map((place, index) => ({
    id: `local-inspiration-${place.id}-${index}`,
    title: `${place.name} 半日路线灵感`,
    source: "本地规划",
    author: index % 2 === 0 ? "周末生活方式灵感" : "本地玩乐整理",
    summary: `围绕${place.name}整理的灵感摘要：${place.recommendation} 适合${place.bestFor.slice(0, 2).join("、")}，可以搭配附近第二站。`,
    placeNames: [place.name, ...(place.nearbyPlaceIds ?? []).map((id) => placeService.getPlace(id)?.name ?? "").filter(Boolean)].slice(0, 3),
    tags: [...place.tags, ...place.categories].slice(0, 5),
    imageTone: tones[index % tones.length],
    rightsNote: "本地规划摘要，不抓取原文或图片；接入合规搜索 API 或用户授权导入后会展示来源链接。",
  }));
};

const isBlockedArticle = (article: InspirationArticle) =>
  /百科|词典|维基|语言学习|英语学习|课程|教程|教育平台/i.test(`${article.title} ${article.summary}`)
  || /wikipedia\.org|baike\.baidu\.com|zdic\.net|dict\.youdao\.com|edu\.cn|mooc|quizlet/i.test(article.sourceUrl ?? "");

export const inspirationSearchService = {
  async search(payload: SearchPayload): Promise<InspirationArticle[]> {
    const endpoint =
      (import.meta.env.VITE_INSPIRATION_SEARCH_ENDPOINT as string | undefined) ??
      ((import.meta.env.VITE_API_BASE_URL as string | undefined) ? `${import.meta.env.VITE_API_BASE_URL}/inspiration-search` : undefined);
    if (!endpoint) return localMock(payload);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { ...supabaseFunctionHeaders, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) return localMock(payload);
      const data = (await response.json()) as { articles?: InspirationArticle[] };
      const safeArticles = (data.articles ?? []).filter((article) => !isBlockedArticle(article));
      return safeArticles.length ? safeArticles : localMock(payload);
    } catch {
      return localMock(payload);
    }
  },
};
