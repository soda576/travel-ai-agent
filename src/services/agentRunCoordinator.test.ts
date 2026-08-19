import { describe, expect, it, vi } from "vitest";
import type { AgentResult, AgentRunEvent } from "../types/agent";
import type { ConversationMessage } from "../types/conversation";
import { createEmptyPlanningState } from "../types/planningState";
import { AgentRunCoordinator } from "./agentRunCoordinator";

const guideResult = (): AgentResult => ({
  version: "agent-turn.v2",
  kind: "guide",
  planningState: { ...createEmptyPlanningState(), destination: "南锣鼓巷", confirmed: true, missingFields: [] },
  planSession: {
    id: "ps-coordinator",
    cityId: "beijing",
    destination: "南锣鼓巷",
    origin: "北京站",
    date: "2026-08-15",
    endDate: "2026-08-15",
    companion: "2–3 人",
    budgetLevel: "100to300",
    mode: "manual",
    theme: "周末探索",
    candidatePlaceNames: ["南锣鼓巷"],
    selectedPlaceIds: [],
    summary: "测试攻略",
    weatherAdvice: "待核验",
    budgetText: "待核验",
    timeline: [],
    transportOptions: [],
    sourceAudit: [],
    generatedAt: "2026-08-13T00:00:00.000Z",
    updatedAt: "2026-08-13T00:00:00.000Z",
    persistence: "local",
    generationSource: "rules",
    provider: "rules",
    model: "test",
    mapState: "unavailable",
  },
  evidence: [],
  sourceAudit: [],
  provider: "rules",
  model: "test",
  generationSource: "rules",
  mapState: "unavailable",
  replyMarkdown: "### 测试攻略",
});

const waitForCompletion = async (coordinator: AgentRunCoordinator, conversationId: string) => {
  await vi.waitFor(() => expect(coordinator.getSnapshot(conversationId)?.phase).toBe("succeeded"));
  return coordinator.getSnapshot(conversationId)!;
};

describe("AgentRunCoordinator", () => {
  it("owns one confirm run outside the page and writes one deterministic reply", async () => {
    const addMessage = vi.fn((message: Omit<ConversationMessage, "id" | "createdAt"> & { id?: string }) => ({
      ...message,
      id: message.id ?? "msg-result",
      createdAt: "2026-08-13T00:00:01.000Z",
    }));
    let resolveRuntime: ((result: AgentResult) => void) | undefined;
    const runtime = {
      run: vi.fn((_request: unknown, options: { onEvent: (event: AgentRunEvent) => void } = { onEvent: () => undefined }) => new Promise<AgentResult>((resolve) => {
        resolveRuntime = (result) => {
          const event: AgentRunEvent = {
            id: "edge-event",
            runId: "edge-run",
            sequence: 1,
            stage: "planning",
            label: "生成攻略",
            source: "rules",
            status: "running",
            startedAt: "2026-08-13T00:00:00.000Z",
          };
          options.onEvent(event);
          resolve(result);
        };
      })),
    };
    const coordinator = new AgentRunCoordinator({
      runtime,
      storage: undefined,
      conversationStore: {
        addMessage,
        updatePlanningState: vi.fn(),
        setLatestPlanSession: vi.fn(),
        rename: vi.fn(),
        get: vi.fn(() => ({ id: "conv-1", title: "新建旅行对话", cityId: "beijing", status: "planning" as const, createdAt: "", updatedAt: "", persistence: "local" as const })),
      },
    });
    const snapshots: string[] = [];
    coordinator.subscribe("conv-1", (snapshot) => {
      if (snapshot) snapshots.push(snapshot.phase);
    });
    const request = {
      conversationId: "conv-1",
      messageId: "msg-confirm",
      text: "确认生成攻略",
      attachmentIds: [],
      cityId: "beijing",
      action: { type: "confirm" as const },
      planningState: { ...createEmptyPlanningState(), destination: "南锣鼓巷", confirmed: false },
    };

    const first = coordinator.start(request);
    const second = coordinator.start(request);
    expect(second.runId).toBe(first.runId);
    expect(runtime.run).toHaveBeenCalledTimes(1);
    expect(first.events).toHaveLength(1);
    expect(first.events[0].label).toBe("已提交攻略生成");

    resolveRuntime?.(guideResult());
    const completed = await waitForCompletion(coordinator, "conv-1");
    expect(completed.resultMessageId).toBe(`msg-agent-${first.runId}`);
    expect(addMessage).toHaveBeenCalledTimes(1);
    expect(snapshots).toContain("succeeded");
  });
});
