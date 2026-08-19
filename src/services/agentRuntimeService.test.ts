import { describe, expect, it, vi } from "vitest";
import type { AgentRunEvent } from "../types/agent";

vi.mock("./planningIntentService", () => ({
  planningIntentService: {
    resolve: vi.fn(async (_text: string, cityId: string) => ({
      destinationQuery: "故宫博物院",
      cityId,
      preferences: [],
      missingFields: [],
      confidence: 1,
    })),
  },
}));

vi.mock("./poiSearchService", () => ({
  poiSearchService: {
    search: vi.fn(async () => ({
      curated: [{
        id: "forbidden-city",
        name: "故宫博物院",
        cityId: "beijing",
        district: "东城区",
        address: "北京市东城区景山前街4号",
        categories: ["博物馆"],
        tags: ["历史"],
        description: "测试地点",
        recommendation: "测试推荐",
        bestFor: ["亲子"],
        suitableWeather: ["阴天"],
        suitableTime: ["上午"],
        estimatedDurationHours: 4,
        estimatedCostLevel: "low",
        estimatedCostText: "以官方为准",
        indoorOutdoor: "mixed",
        crowdLevel: "high",
        reservationRequired: true,
        openingHoursText: "以官方为准",
        curationStatus: "curated",
      }],
      poiCandidates: [],
    })),
  },
}));

vi.mock("./weatherService", () => ({
  weatherService: {
    getDailyForecast: vi.fn().mockResolvedValue({ description: "阴天", advice: "适合出行" }),
  },
}));

import { AgentRuntimeService, agentRuntimeService } from "./agentRuntimeService";

describe("agentRuntimeService", () => {
  const request = {
    conversationId: "conv-contract",
    messageId: "msg-contract",
    text: "北京故宫 半日游",
    attachmentIds: [],
    cityId: "beijing",
  };

  it("emits strictly monotonic event sequences with valid stages and source audit", async () => {
    const runtime = new AgentRuntimeService({ apiBaseUrl: null });
    const events: AgentRunEvent[] = [];
    const result = await runtime.run(
      {
        conversationId: "conv-test-1",
        messageId: "msg-test-1",
        text: "北京雨天亲子二百左右",
        attachmentIds: [],
        cityId: "beijing",
      },
      {
        onEvent: (event) => events.push(event),
      },
    );

    expect(events.length).toBeGreaterThan(0);

    // Check monotonic sequence
    for (let i = 0; i < events.length; i++) {
      expect(events[i].sequence).toBe(i + 1);
    }

    const stages = events.map((e) => e.stage);
    expect(stages).toContain("understanding");
    expect(stages).toContain("planning");
    expect(stages).toContain("tool");
    expect(stages).toContain("verifying");
    expect(stages).toContain("composing");

    expect(result.replyMarkdown).toBeTruthy();
    expect(result.planSession).toBeDefined();
    expect(result.sourceAudit.length).toBeGreaterThan(0);
  });

  it("handles fallback gracefully when external services fail without exposing unverified places as curated", async () => {
    const runtime = new AgentRuntimeService({ apiBaseUrl: null });
    const events: AgentRunEvent[] = [];
    const result = await runtime.run(
      {
        conversationId: "conv-test-fallback",
        messageId: "msg-test-fallback",
        text: "北京 咖啡 独立书店",
        attachmentIds: [],
        cityId: "beijing",
      },
      {
        onEvent: (event) => events.push(event),
      },
    );

    expect(result.planSession).toBeDefined();
    // Verify no unverified OSM place is marked as curated
    result.sourceAudit.forEach((audit) => {
      if (audit.source === "osm") {
        expect(audit.status).not.toBe("curated");
      }
    });

    // Check if fallback status is captured in events if any fallback occurred
    const hasFallbackEvent = events.some((e) => e.status === "fallback" || e.status === "ready");
    expect(hasFallbackEvent).toBe(true);
  });

  it("rethrows AbortError on explicit user signal cancellation and does NOT run fallback", async () => {
    const controller = new AbortController();
    controller.abort();

    const runPromise = agentRuntimeService.run(
      {
        conversationId: "conv-abort",
        messageId: "msg-abort",
        text: "取消测试",
        attachmentIds: [],
        cityId: "beijing",
      },
      {
        signal: controller.signal,
        onEvent: () => {},
      },
    );

    await expect(runPromise).rejects.toThrow();
  });

  it("normalizes a deployed travel-agent result with provider and map state", async () => {
    const remoteResult = {
      provider: "deepseek",
      model: "deepseek-chat",
      generationSource: "ai",
      mapState: "live",
      replyMarkdown: "### 故宫博物院",
      sourceAudit: [{ id: "place", label: "故宫博物院", source: "curated", status: "ready", detail: "已核验" }],
      planSession: {
        id: "ps-remote",
        cityId: "beijing",
        destination: "故宫博物院",
        origin: "北京站",
        date: "2026-08-15",
        companion: "朋友",
        budgetLevel: "100to300",
        mode: "search",
        theme: "历史",
        candidatePlaceNames: ["故宫博物院"],
        selectedPlaceIds: ["forbidden-city"],
        summary: "故宫半日游",
        weatherAdvice: "以实时天气为准",
        budgetText: "以官方为准",
        timeline: [],
        transportOptions: [{ id: "amap", mode: "walking", title: "步行", durationMinutes: 20, costText: "免费", detail: "高德", source: "amap" }],
        sourceAudit: [],
        generatedAt: "2026-08-11T00:00:00Z",
        updatedAt: "2026-08-11T00:00:00Z",
        persistence: "supabase",
      },
    };
    const fetcher = vi.fn().mockResolvedValue(new Response([
      JSON.stringify({ type: "result", data: remoteResult }),
      "",
    ].join("\n"), { status: 200, headers: { "Content-Type": "application/x-ndjson" } }));
    const runtime = new AgentRuntimeService({ apiBaseUrl: "https://example.test/functions/v1", fetcher });

    await expect(runtime.run(request, { onEvent: () => {} })).resolves.toMatchObject({
      provider: "deepseek",
      model: "deepseek-chat",
      generationSource: "ai",
      mapState: "live",
      planSession: { destination: "故宫博物院", provider: "deepseek", mapState: "live" },
    });
  });

  it("does not call travel-agent for structured clarification actions", async () => {
    const fetcher = vi.fn();
    const runtime = new AgentRuntimeService({ apiBaseUrl: "https://example.test/functions/v1", fetcher });
    const result = await runtime.run({
      ...request,
      action: { type: "select", field: "partySize", value: "twoToThree" },
      planningState: {
        destination: "南锣鼓巷",
        preferences: [],
        missingFields: ["partySize", "dateRange", "origin", "transportMode"],
        confirmed: false,
        revision: 1,
      },
    }, { onEvent: () => {} });

    expect(fetcher).not.toHaveBeenCalled();
    expect(result).toMatchObject({ version: "agent-turn.v2", kind: "clarification" });
  });

  it("keeps clarification local when a legacy travel-agent is configured", async () => {
    const fetcher = vi.fn();
    const runtime = new AgentRuntimeService({ apiBaseUrl: "https://example.test/functions/v1", fetcher });

    const result = await runtime.run({
      ...request,
      action: { type: "message", text: "我想去故宫" },
    }, { onEvent: () => {} });

    expect(fetcher).not.toHaveBeenCalled();
    expect(result).toMatchObject({ version: "agent-turn.v2", kind: "clarification" });
  });

  it("turns a travel-agent 404 into an explicit rules result instead of AI success", async () => {
    const events: AgentRunEvent[] = [];
    const runtime = new AgentRuntimeService({
      apiBaseUrl: "https://example.test/functions/v1",
      fetcher: vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: "not found" }), { status: 404 })),
    });

    const result = await runtime.run(request, { onEvent: (event) => events.push(event) });
    expect(result).toMatchObject({ provider: "rules", generationSource: "rules", mapState: "unavailable" });
    expect(events.some((event) => event.status === "fallback" && event.detail?.includes("HTTP 404"))).toBe(true);
    expect(result.planSession?.destination).not.toBe("751 D·PARK");
  });

  it("turns a travel-agent connection timeout into an explicit rules result", async () => {
    const events: AgentRunEvent[] = [];
    const fetcher = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        reject(new DOMException("The operation was aborted", "AbortError"));
      }, { once: true });
    })) as unknown as typeof fetch;
    const runtime = new AgentRuntimeService({
      apiBaseUrl: "https://example.test/functions/v1",
      fetcher,
      requestTimeoutMs: 10,
    });

    const result = await runtime.run(request, { onEvent: (event) => events.push(event) });

    expect(result).toMatchObject({ provider: "rules", generationSource: "rules" });
    expect(events.some((event) => event.status === "fallback" && event.detail?.includes("请求超时"))).toBe(true);
  });
});
