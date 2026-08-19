import type { GuidePlan, TimelineItem } from "./route";

export type AiProvider = "deepseek" | "openai" | "qwen";

export type AiGuideResult = {
  summary: string;
  recommendationReason: string;
  todayFit: string;
  timeline: TimelineItem[];
  mapPoints: GuidePlan["mapPoints"];
  pitfalls: string[];
  secondStopName?: string;
  budgetText: string;
  weatherAdvice: string;
  sourceNotes: string[];
};

export type AiProxyResponse = {
  provider: AiProvider;
  model: string;
  schemaVersion: "guide.v1";
  result: AiGuideResult;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  } | null;
};
