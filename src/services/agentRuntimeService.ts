import { isAgentTurnResult, type AgentRequest, type AgentResult, type AgentRunEvent, type AgentRuntime } from "../types/agent";
import { DeterministicPlanExecuteRuntime } from "./deterministicAgentRuntime";
import { runProgressivePlanningTurn } from "./progressivePlanningService";
import { supabaseFunctionHeaders } from "./supabaseClient";

export type RunAgentOptions = {
  signal?: AbortSignal;
  onEvent: (event: AgentRunEvent) => void;
};

export type AgentRuntimeServiceOptions = {
  apiBaseUrl?: string | null;
  fetcher?: typeof fetch;
  fallbackRuntime?: AgentRuntime;
  requestTimeoutMs?: number;
};

export const DEFAULT_AGENT_REQUEST_TIMEOUT_MS = 75_000;

export const advanceClarification = (request: AgentRequest) => runProgressivePlanningTurn(request);

export const isGuideGenerationRequest = (request: AgentRequest) => request.action?.type === "confirm";

export class AgentRuntimeService {
  private readonly apiBaseUrl: string | undefined;
  private readonly fetcher: typeof fetch;
  private readonly fallbackRuntime: AgentRuntime;
  private readonly requestTimeoutMs: number;

  constructor(options: AgentRuntimeServiceOptions = {}) {
    this.apiBaseUrl = options.apiBaseUrl === null
      ? undefined
      : options.apiBaseUrl ?? (import.meta.env.VITE_API_BASE_URL as string | undefined);
    // Keep the browser receiver attached. Some WebView/browser implementations
    // reject an unbound native fetch function with "Illegal invocation".
    this.fetcher = options.fetcher ?? fetch.bind(globalThis);
    this.fallbackRuntime = options.fallbackRuntime ?? new DeterministicPlanExecuteRuntime();
    this.requestTimeoutMs = options.requestTimeoutMs ?? DEFAULT_AGENT_REQUEST_TIMEOUT_MS;
  }

  private fallback(request: AgentRequest, options: RunAgentOptions, reason: string): Promise<AgentResult> {
    options.onEvent({
      id: `fallback-${Date.now()}`,
      runId: `fallback-${request.messageId}`,
      sequence: 1,
      stage: "verifying",
      label: "使用规则降级",
      detail: reason,
      source: "rules",
      status: "fallback",
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
    });
    return this.fallbackRuntime.run(
      request,
      (event) => options.onEvent({ ...event, sequence: event.sequence + 1 }),
      options.signal,
    );
  }

  async run(request: AgentRequest, options: RunAgentOptions = { onEvent: () => undefined }): Promise<AgentResult> {
    if (options?.signal?.aborted) {
      throw new AgentCancelledError();
    }

    // V2 clarification is a local typed state-machine transition. It must not
    // start the research/writer endpoint or emit a guide-generation trace.
    if (request.action && !isGuideGenerationRequest(request)) {
      return advanceClarification(request);
    }

    // A deployed browser client can reach a co-located Supabase function
    // without exposing a private key. Keep explicit `null` as the opt-out used
    // by unit tests and non-browser callers, while allowing same-origin E2E and
    // production deployments to exercise the real function path.
    const apiBaseUrl = this.apiBaseUrl ?? (typeof window !== "undefined" ? "/functions/v1" : undefined);

    if (apiBaseUrl) {
      const requestController = new AbortController();
      const timeoutId = setTimeout(() => requestController.abort(), this.requestTimeoutMs);
      const removeAbortListener = options.signal
        ? (() => {
            const abort = () => requestController.abort();
            options.signal?.addEventListener("abort", abort, { once: true });
            return () => options.signal?.removeEventListener("abort", abort);
          })()
        : () => {};
      try {
        const response = await this.fetcher(`${apiBaseUrl.replace(/\/$/, "")}/travel-agent`, {
          method: "POST",
          headers: {
            ...supabaseFunctionHeaders,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(request),
          signal: requestController.signal,
        });
        if (!response.ok) {
          return await this.fallback(request, options, `travel-agent 返回 HTTP ${response.status}，未伪装为 AI 成功。`);
        }

        if (response.ok && response.body) {
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          let finalResult: AgentResult | undefined;

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed) continue;
              try {
                const parsed = JSON.parse(trimmed);
                if (parsed.type === "event") {
                  options.onEvent(parsed.data as AgentRunEvent);
                } else if (parsed.type === "result") {
                  finalResult = parsed.data as AgentResult;
                }
              } catch {
                // Skip unparseable stream chunk
              }
            }
          }

          if (finalResult) {
            const normalized = normalizeAgentResult(finalResult);
            if (request.action && !isAgentTurnResult(normalized)) {
              return await this.fallback(request, options, "travel-agent 返回旧版攻略协议，已切换到渐进式规划流程。");
            }
            return normalized;
          }
          return await this.fallback(request, options, "travel-agent 未返回合法结果，已使用规则降级。");
        }
        return await this.fallback(request, options, "travel-agent 未返回流式响应，已使用规则降级。");
      } catch (err: unknown) {
        if (options?.signal?.aborted) {
          throw new AgentCancelledError();
        }
        if (requestController.signal.aborted) {
          return await this.fallback(request, options, "travel-agent 请求超时，已使用规则降级。");
        }
        return await this.fallback(
          request,
          options,
          `travel-agent 网络或协议失败：${err instanceof Error ? err.message : "unknown error"}。`,
        );
      } finally {
        clearTimeout(timeoutId);
        removeAbortListener();
      }
    }

    if (options?.signal?.aborted) {
      throw new AgentCancelledError();
    }

    return this.fallback(request, options, "未配置 travel-agent 服务，使用规则引擎生成。");
  }
}

export class AgentCancelledError extends Error {
  constructor() {
    super("User cancelled agent execution");
    this.name = "AgentCancelledError";
  }
}

const normalizeAgentResult = (value: AgentResult): AgentResult => {
  if (isAgentTurnResult(value)) return value;
  const planSession = value.planSession
    ? {
        ...value.planSession,
        provider: value.provider ?? value.planSession.provider,
        model: value.model ?? value.planSession.model,
        generationSource: value.generationSource ?? value.planSession.generationSource ?? "rules",
        mapState: value.mapState ?? value.planSession.mapState ?? "unavailable",
      }
    : undefined;
  return {
    ...value,
    version: value.version ?? "agent-turn.v1",
    provider: value.provider || planSession?.provider || "unknown",
    model: value.model || planSession?.model || "unknown",
    generationSource: value.generationSource || planSession?.generationSource || "rules",
    mapState: value.mapState || planSession?.mapState || "unavailable",
    planSession,
  };
};

export const agentRuntimeService = new AgentRuntimeService();
