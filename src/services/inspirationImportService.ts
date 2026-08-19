import type { ParsedInspiration } from "../types/inspiration";
import { placeService } from "./placeService";
import { supabaseFunctionHeaders } from "./supabaseClient";

const knownTags = ["拍照", "吃喝", "咖啡", "展览", "小众", "室内", "户外", "情侣", "Citywalk", "市集", "温泉"];
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;

export interface InspirationImportService {
  parseText(content: string): Promise<ParsedInspiration>;
  parseUrl(url: string): Promise<ParsedInspiration>;
}

export const inspirationImportService: InspirationImportService = {
  async parseText(content: string): Promise<ParsedInspiration> {
    if (apiBaseUrl && content.trim()) {
      const response = await fetch(`${apiBaseUrl}/llm-proxy`, {
        method: "POST",
        headers: { ...supabaseFunctionHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "import-inspiration",
          inspirationText: content,
          places: placeService.listPlaces("beijing").slice(0, 80).map((place) => ({
            id: place.id,
            name: place.name,
            tags: place.tags,
            categories: place.categories,
          })),
        }),
      });
      if (response.ok) {
        const data = await response.json();
        const result = data.result;
        if (result) {
          return {
            places: result.mapPoints?.map((point: { placeName?: string }) => point.placeName).filter(Boolean) ?? [],
            tags: result.sourceNotes ?? ["AI 解析"],
            suitableFor: [result.todayFit ?? "周末出门"],
            possibleRoute: result.timeline?.map((item: { title?: string }) => item.title).filter(Boolean) ?? [],
            userNote: result.summary ?? content.slice(0, 80),
          };
        }
      }
    }
    const places = placeService
      .listPlaces("beijing")
      .filter((place) => content.includes(place.name) || place.name.split(" ")[0] && content.includes(place.name.split(" ")[0]))
      .map((place) => place.name);
    const tags = knownTags.filter((tag) => content.includes(tag));
    return {
      places: Array.from(new Set(places)).slice(0, 6),
      tags,
      suitableFor: tags.includes("情侣") ? ["情侣约会", "半日出门"] : ["朋友周末", "轻松探索"],
      possibleRoute: places.length ? places.slice(0, 3) : ["先选一个主目的地", "附近咖啡休息", "顺路第二站"],
      userNote: content.slice(0, 80),
    };
  },
  async parseUrl(url: string): Promise<ParsedInspiration> {
    return {
      places: [],
      tags: ["灵感链接", "等待分享文本"],
      suitableFor: ["用户授权导入"],
      sourceUrl: url,
      possibleRoute: ["复制平台分享文本", "补充正文或笔记摘要", "重新整理灵感"],
      userNote: "链接已保存，但不会自动抓取内容。请把小红书分享文本或你有权使用的正文一并粘贴后再解析。",
    };
  },
};
