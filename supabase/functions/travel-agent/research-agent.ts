import type { EvidenceItem, PlanningState } from "./contracts.ts";
import { articlesToEvidence } from "./evidence.ts";

export type ResearchSearchResponse = {
  articles?: unknown[];
  source?: "serper" | "serpapi" | "tavily" | "fallback";
  providers?: Array<"serper" | "serpapi" | "tavily">;
  providerOutcomes?: Array<{ provider: string; outcome: string; cardCount: number }>;
  fallbackReason?: string;
};

export type ResearchResult = {
  evidence: EvidenceItem[];
  providers: string[];
  providerOutcomes: Array<{ provider: string; outcome: string; cardCount: number }>;
  status: "ready" | "unavailable" | "partial";
  fallbackReason?: string;
};

export type ResearchSearcher = (query: string, placeName: string) => Promise<ResearchSearchResponse>;

const daysFor = (state: PlanningState) => {
  if (!state.startDate || !state.endDate) return 1;
  const start = new Date(`${state.startDate}T12:00:00+08:00`).getTime();
  const end = new Date(`${state.endDate}T12:00:00+08:00`).getTime();
  return Math.max(1, Math.min(7, Math.floor((end - start) / 86_400_000) + 1));
};

export const researchQueriesFor = (state: PlanningState) => {
  const destination = state.destination ?? "用户目的地";
  const preference = state.preferences[0] ?? "周末";
  const days = daysFor(state);
  return [
    `${destination} 游玩攻略 交通`,
    `${destination} 官方 开放时间 预约`,
    `${destination} 周边 景点 ${days}日游`,
    `${destination} ${preference} 攻略`,
  ];
};

export const researchTravelPlan = async (state: PlanningState, searcher: ResearchSearcher): Promise<ResearchResult> => {
  const responses = await Promise.all(researchQueriesFor(state).map((query) => searcher(query, state.destination ?? "用户目的地").catch((error) => ({ source: "fallback" as const, fallbackReason: error instanceof Error ? error.message : "search failed" }))));
  const evidence: EvidenceItem[] = [];
  const providers = new Set<string>();
  const providerOutcomes: ResearchResult["providerOutcomes"] = [];
  const reasons: string[] = [];
  for (const response of responses) {
    for (const provider of response.providers ?? []) providers.add(provider);
    providerOutcomes.push(...(response.providerOutcomes ?? []));
    if (response.fallbackReason) reasons.push(response.fallbackReason);
    const provider = response.source && response.source !== "fallback" ? response.source : "curated";
    evidence.push(...articlesToEvidence(response.articles ?? [], provider, state.destination ?? "用户目的地"));
  }
  const unique = [...new Map(evidence.map((item) => [item.sourceUrl ?? item.id, item])).values()].slice(0, 20);
  return {
    evidence: unique,
    providers: [...providers],
    providerOutcomes,
    status: unique.length > 0 ? (reasons.length > 0 ? "partial" : "ready") : "unavailable",
    ...(reasons.length > 0 ? { fallbackReason: [...new Set(reasons)].join("；") } : {}),
  };
};
