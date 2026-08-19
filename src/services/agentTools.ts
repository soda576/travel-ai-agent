import { placeService } from "./placeService";
import { weatherService } from "./weatherService";
import { inspirationImportService } from "./inspirationImportService";
import { inspirationSearchService } from "./inspirationSearchService";
import { planningIntentService } from "./planningIntentService";
import { poiSearchService } from "./poiSearchService";
import { planSessionService } from "./planSessionService";
import type { Place } from "../types/place";

export const agentTools = {
  async resolveIntent(text: string, cityId: string) {
    return planningIntentService.resolve(text, cityId);
  },

  async searchPlaces(query: string, cityId: string): Promise<Place[]> {
    const all = placeService.listPlaces(cityId);
    const clean = query.trim();
    if (!clean) return all;

    const embeddedPlace = all
      .flatMap((place) => [place.name, ...(place.aliases ?? [])].map((name) => ({ place, name })))
      .filter(({ name }) => name.length >= 2 && clean.includes(name))
      .sort((left, right) => right.name.length - left.name.length)[0]?.place;
    const searchQuery = embeddedPlace?.name ?? clean;
    const hybrid = await poiSearchService.search(searchQuery, cityId).catch(() => ({ curated: [], poiCandidates: [] }));
    const candidates = [...hybrid.curated, ...hybrid.poiCandidates];
    const matched = candidates.filter(
      (p) =>
        p.name.includes(searchQuery) ||
        searchQuery.includes(p.name) ||
        p.district.includes(searchQuery) ||
        p.tags.some((t) => searchQuery.includes(t) || t.includes(searchQuery)) ||
        p.categories.some((c) => searchQuery.includes(c) || c.includes(searchQuery)),
    );

    if (matched.length > 0) return matched;
    if (candidates.length > 0) return candidates;
    return embeddedPlace ? [embeddedPlace] : [];
  },

  async parseInspirationText(text: string) {
    return inspirationImportService.parseText(text);
  },

  async parseInspirationUrl(url: string) {
    return inspirationImportService.parseUrl(url);
  },

  async searchInspiration(query: string, cityId: string) {
    return inspirationSearchService.search({ query, cityId });
  },

  async getWeather(cityId: string, date?: string) {
    const targetDate = date || new Date().toISOString().slice(0, 10);
    return weatherService.getDailyForecast(cityId, targetDate).catch(() => undefined);
  },

  async savePlan(session: Parameters<typeof planSessionService.savePlanSession>[0]) {
    return planSessionService.savePlanSession(session);
  },
};

export type TravelAgentTools = typeof agentTools;
