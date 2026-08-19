import { AgentCancelledError, agentRuntimeService, type RunAgentOptions } from "./agentRuntimeService";
import { conversationService } from "./conversationService";
import { isAgentTurnResult, type AgentRequest, type AgentResult, type AgentRunEvent, type AgentRunSnapshot } from "../types/agent";
import type { Conversation, ConversationMessage } from "../types/conversation";

const RUNS_KEY = "qunawan.agent_runs.v2";
const INTERRUPTED_MESSAGE = "页面刷新或连接切换导致生成中断，可重新确认生成。";

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

type RuntimeLike = {
  run: (request: AgentRequest, options?: RunAgentOptions) => Promise<AgentResult>;
};

type ConversationStore = {
  addMessage: (input: Omit<ConversationMessage, "id" | "createdAt"> & { id?: string; createdAt?: string }) => ConversationMessage;
  updatePlanningState: (id: string, planningState: NonNullable<Conversation["planningState"]>, currentStep?: string) => Conversation | undefined;
  setLatestPlanSession: (id: string, planSessionId: string) => Conversation | undefined;
  rename: (id: string, title: string) => Conversation | undefined;
  get: (id: string) => Conversation | undefined;
  update?: (id: string, patch: Partial<Conversation>) => Conversation | undefined;
};

type Listener = (snapshot: AgentRunSnapshot | undefined) => void;

export type AgentRunCoordinatorOptions = {
  runtime?: RuntimeLike;
  conversationStore?: ConversationStore;
  storage?: StorageLike;
};

type ActiveRun = {
  snapshot: AgentRunSnapshot;
  listeners: Set<Listener>;
  controller?: AbortController;
};

const memoryStorage = new Map<string, string>();

const defaultStorage = (): StorageLike => {
  if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
  return {
    getItem: (key) => memoryStorage.get(key) ?? null,
    setItem: (key, value) => memoryStorage.set(key, value),
    removeItem: (key) => memoryStorage.delete(key),
  };
};

const copySnapshot = (snapshot: AgentRunSnapshot): AgentRunSnapshot => ({
  ...snapshot,
  events: snapshot.events.map((event) => ({ ...event })),
});

const nowIso = () => new Date().toISOString();

const runIdFor = (conversationId: string, messageId: string) => {
  const normalize = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 80);
  return `agent-run-${normalize(conversationId)}-${normalize(messageId)}`;
};

const resultMessageIdFor = (runId: string) => `msg-agent-${runId}`;

const mergeEvent = (events: AgentRunEvent[], event: AgentRunEvent): AgentRunEvent[] => [
  ...events.filter((existing) => existing.stage !== event.stage),
  event,
].sort((left, right) => left.sequence - right.sequence);

const isDefaultConversationTitle = (title: string) => title.startsWith("新建") || title.startsWith("计划");

const safeTitle = (value?: string) => {
  const title = value?.trim();
  if (!title || /^(?:继续|接着|返回|恢复)(?:\s|$)/.test(title)) return undefined;
  return title.slice(0, 30);
};

export class AgentRunCoordinator {
  private readonly runtime: RuntimeLike;
  private readonly conversationStore: ConversationStore;
  private readonly storage: StorageLike;
  private readonly runs = new Map<string, ActiveRun>();
  private readonly waitingListeners = new Map<string, Set<Listener>>();

  constructor(options: AgentRunCoordinatorOptions = {}) {
    this.runtime = options.runtime ?? agentRuntimeService;
    this.conversationStore = options.conversationStore ?? conversationService;
    this.storage = options.storage ?? defaultStorage();
    this.hydrate();
  }

  private hydrate() {
    let persisted: AgentRunSnapshot[] = [];
    try {
      const raw = this.storage.getItem(RUNS_KEY);
      persisted = raw ? JSON.parse(raw) as AgentRunSnapshot[] : [];
    } catch {
      persisted = [];
    }

    for (const snapshot of persisted) {
      const recovered = snapshot.phase === "queued" || snapshot.phase === "running"
        ? { ...snapshot, phase: "interrupted" as const, error: INTERRUPTED_MESSAGE, updatedAt: nowIso() }
        : snapshot;
      this.runs.set(recovered.conversationId, { snapshot: recovered, listeners: new Set() });
    }
    this.persist();
  }

  private persist() {
    try {
      this.storage.setItem(RUNS_KEY, JSON.stringify([...this.runs.values()].map(({ snapshot }) => snapshot)));
    } catch {
      // Storage is an enhancement; the in-memory coordinator remains usable.
    }
  }

  private notify(active: ActiveRun) {
    const snapshot = copySnapshot(active.snapshot);
    this.persist();
    active.listeners.forEach((listener) => listener(snapshot));
  }

  private update(conversationId: string, patch: Partial<AgentRunSnapshot>) {
    const active = this.runs.get(conversationId);
    if (!active) return;
    active.snapshot = { ...active.snapshot, ...patch, updatedAt: nowIso() };
    this.notify(active);
  }

  getSnapshot(conversationId: string): AgentRunSnapshot | undefined {
    const active = this.runs.get(conversationId);
    return active ? copySnapshot(active.snapshot) : undefined;
  }

  subscribe(conversationId: string, listener: Listener): () => void {
    const active = this.runs.get(conversationId);
    if (active) {
      active.listeners.add(listener);
      listener(copySnapshot(active.snapshot));
    } else {
      const listeners = this.waitingListeners.get(conversationId) ?? new Set<Listener>();
      listeners.add(listener);
      this.waitingListeners.set(conversationId, listeners);
      listener(undefined);
    }
    return () => {
      this.runs.get(conversationId)?.listeners.delete(listener);
      const listeners = this.waitingListeners.get(conversationId);
      listeners?.delete(listener);
      if (listeners?.size === 0) this.waitingListeners.delete(conversationId);
    };
  }

  start(request: AgentRequest): AgentRunSnapshot {
    if (request.action?.type !== "confirm") {
      throw new Error("AgentRunCoordinator 只接受最终确认动作。");
    }

    const existing = this.runs.get(request.conversationId);
    if (existing && (existing.snapshot.phase === "queued" || existing.snapshot.phase === "running" || existing.snapshot.phase === "succeeded")) {
      return copySnapshot(existing.snapshot);
    }

    const startedAt = nowIso();
    const runId = runIdFor(request.conversationId, request.messageId);
    const active: ActiveRun = {
      snapshot: {
        runId,
        conversationId: request.conversationId,
        messageId: request.messageId,
        phase: "queued",
        events: [{
          id: `${runId}-queued`,
          runId,
          sequence: 1,
          stage: "planning",
          label: "已提交攻略生成",
          detail: "已收到最终确认，正在等待攻略生成服务。",
          source: "client",
          status: "running",
          startedAt,
        }],
        startedAt,
        updatedAt: startedAt,
      },
      listeners: existing?.listeners ?? this.waitingListeners.get(request.conversationId) ?? new Set(),
    };
    this.waitingListeners.delete(request.conversationId);
    this.runs.set(request.conversationId, active);
    this.notify(active);
    void this.execute(active, request);
    return copySnapshot(active.snapshot);
  }

  cancel(conversationId: string) {
    const active = this.runs.get(conversationId);
    if (!active || (active.snapshot.phase !== "queued" && active.snapshot.phase !== "running")) return;
    active.controller?.abort();
    this.update(conversationId, { phase: "cancelled", error: "已停止本次攻略生成。" });
  }

  private async execute(active: ActiveRun, request: AgentRequest) {
    const controller = new AbortController();
    active.controller = controller;
    this.update(request.conversationId, { phase: "running" });

    const emit = (event: AgentRunEvent) => {
      if (active.snapshot.phase === "cancelled") return;
      const normalized: AgentRunEvent = {
        ...event,
        id: `${active.snapshot.runId}-${event.id}`,
        runId: active.snapshot.runId,
        sequence: Math.max(1, event.sequence),
      };
      this.update(request.conversationId, { events: mergeEvent(active.snapshot.events, normalized) });
    };

    try {
      const result = await this.runtime.run(request, { signal: controller.signal, onEvent: emit });
      if (active.snapshot.phase === "cancelled") return;
      const resultMessageId = resultMessageIdFor(active.snapshot.runId);
      this.persistResult(request, result, resultMessageId);
      const readyAt = nowIso();
      const events = active.snapshot.events.map((event) => event.status === "running"
        ? { ...event, status: "ready" as const, completedAt: readyAt }
        : event);
      this.update(request.conversationId, { phase: "succeeded", events, resultMessageId });
    } catch (error: unknown) {
      if (active.snapshot.phase === "cancelled" || controller.signal.aborted || error instanceof AgentCancelledError || (error instanceof Error && error.name === "AbortError")) {
        if (active.snapshot.phase !== "cancelled") this.update(request.conversationId, { phase: "cancelled", error: "已停止本次攻略生成。" });
        return;
      }
      const message = error instanceof Error ? error.message : "攻略生成服务异常。";
      this.update(request.conversationId, { phase: "failed", error: `攻略生成失败：${message}` });
    } finally {
      active.controller = undefined;
    }
  }

  private persistResult(request: AgentRequest, result: AgentResult, resultMessageId: string) {
    if (isAgentTurnResult(result)) {
      this.conversationStore.updatePlanningState(request.conversationId, result.planningState, result.kind);
    }

    const isGuide = !isAgentTurnResult(result) || result.kind === "guide";
    const content = isAgentTurnResult(result)
      ? result.replyMarkdown || (result.kind === "clarification" ? result.question.prompt : "请确认出行条件")
      : result.replyMarkdown;
    const message = this.conversationStore.addMessage({
      id: resultMessageId,
      conversationId: request.conversationId,
      role: "assistant",
      kind: isGuide ? "guide" : result.kind === "clarification" ? "question" : "confirmation",
      content,
      attachmentIds: [],
      sourceAudit: isGuide ? result.sourceAudit : [],
      planSessionId: isGuide && result.planSession ? result.planSession.id : undefined,
      planSessionSnapshot: isGuide && result.planSession ? result.planSession : undefined,
      structuredPayload: isAgentTurnResult(result) ? result : undefined,
    });

    if (isGuide && result.planSession) {
      this.conversationStore.setLatestPlanSession(request.conversationId, result.planSession.id);
      this.conversationStore.update?.(request.conversationId, { status: "saved" });
    }

    const conversation = this.conversationStore.get(request.conversationId);
    const destination = isAgentTurnResult(result) ? result.planningState.destination : undefined;
    const suggestedTitle = !isAgentTurnResult(result)
      ? result.suggestedTitle
      : result.kind === "guide" ? result.suggestedTitle || destination : undefined;
    const title = safeTitle(suggestedTitle);
    if (conversation && isDefaultConversationTitle(conversation.title) && title) {
      this.conversationStore.rename(request.conversationId, title);
    }

    // Keep this reference explicit: addMessage is idempotent by resultMessageId.
    void message;
  }

  _resetForTests() {
    this.runs.clear();
    this.waitingListeners.clear();
    this.storage.removeItem(RUNS_KEY);
  }
}

export const agentRunCoordinator = new AgentRunCoordinator();
