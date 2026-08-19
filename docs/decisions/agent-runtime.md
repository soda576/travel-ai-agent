# ADR 001: Framework-Neutral Travel Agent Runtime Architecture

- **Status**: Accepted
- **Date**: 2026-08-11
- **Deciders**: Antigravity AI Engineering Team

## 1. Context & Motivation

The "去哪玩" project is a web-first travel planning application built with React 19, TypeScript, and Supabase Edge Functions. We need a multi-turn travel planning Agent that can:
- Parse user prompts, link attachments, and preferences.
- Perform structured tool calls (POI search, weather lookup, inspiration search, guide assembly).
- Verify candidate place curation status and source authenticity (prevent AI hallucinations).
- Emit real-time, streamable execution events (`AgentRunEvent`) without showing raw/hidden Chain-of-Thought reasoning to the user.
- Seamlessly fall back to deterministic rule-based planning when LLM or external search API keys are missing/failing.

## 2. Decision: Custom Plan-and-Execute Agent Runtime

We choose a **Custom Plan-and-Execute Agent Runtime** implemented in pure TypeScript.

### Why not heavy frameworks (LangGraph / AutoGen)?
1. **Deployment & Dependency Overhead**: LangGraph and AutoGen introduce Python/heavy JS runtime dependencies that increase Supabase Edge Functions cold-start latencies and bundle sizes.
2. **Deterministic Fallback Guarantee**: Heavy frameworks make strict fallback to rule-based engines complex to guarantee across zero-config environments.
3. **Decoupled Contract**: By standardizing a framework-neutral `AgentRuntime` interface (`run(request, emit)`), we retain full freedom to upgrade the internal orchestrator to LangGraph or OpenAI Agents SDK in the future without modifying any React UI components.

## 3. Core Contract Specifications

```ts
export type AgentRunStage =
  | "understanding"
  | "planning"
  | "tool"
  | "verifying"
  | "composing"
  | "saving";

export type AgentRunEvent = {
  id: string;
  runId: string;
  sequence: number;
  stage: AgentRunStage;
  label: string;
  detail?: string;
  toolName?: string;
  source?: string;
  status: "running" | "ready" | "fallback" | "error";
  startedAt: string;
  completedAt?: string;
};

export interface AgentRuntime {
  run(request: AgentRequest, emit: (event: AgentRunEvent) => void): Promise<AgentResult>;
}
```

## 4. Security & Fallback Rules

- **Zero Secret Exposure**: All LLM and Search API keys (`DEEPSEEK_API_KEY`, `AMAP_WEB_SERVICE_KEY`, `OPENAI_API_KEY`) reside exclusively in Supabase Secrets or Edge Function environment variables.
- **Deterministic Rule Fallback**: If LLM API fails or keys are omitted, `DeterministicPlanExecuteRuntime` executes tool pipelines locally and produces valid, non-hallucinated guides.
- **Curation Protection**: OpenStreetMap POI candidates (`curationStatus: "needsReview"`) are never disguised as curated recommendations.
