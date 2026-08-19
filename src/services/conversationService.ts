import type { Conversation, ConversationMessage } from "../types/conversation";
import type { PlanSession } from "../types/planSession";
import type { PlanningState } from "../types/planningState";
import { isSupabaseConfigured, supabase } from "./supabaseClient";
import { hybridStorageManager } from "./hybridStorageManager";
import { tripService } from "./tripService";

const CONV_KEY = "qunawan.conversations";
const MSG_KEY = "qunawan.conversation_messages";
const LEGACY_SESSION_KEY = "qunawan.plan_session";
const MIGRATION_KEY = "qunawan.agent_console_migration_v1";

let memoryStore: Record<string, string> = {};

const getStorage = () => {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  return {
    getItem: (key: string) => memoryStore[key] ?? null,
    setItem: (key: string, val: string) => {
      memoryStore[key] = val;
    },
    removeItem: (key: string) => {
      delete memoryStore[key];
    },
  };
};

const readStorage = <T>(key: string, fallback: T): T => {
  try {
    const raw = getStorage().getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

const writeStorage = <T>(key: string, value: T): void => {
  try {
    getStorage().setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors
  }
};

let lastTimestamp = 0;
const getUniqueNow = (): string => {
  let nowMs = Date.now();
  if (nowMs <= lastTimestamp) {
    nowMs = lastTimestamp + 1;
  }
  lastTimestamp = nowMs;
  return new Date(nowMs).toISOString();
};

/**
 * Minimal UI notification capability (2026-08-15 redesign).
 * Listeners are called synchronously after any mutation so UI shells
 * (e.g. the workspace sidebar) can refresh their lists. Callbacks must not
 * call conversation-service mutators synchronously.
 */
export type ConversationChange = {
  type: "list" | "messages";
  conversationId?: string;
};

type ConversationListener = (change: ConversationChange) => void;

const listeners = new Set<ConversationListener>();

const notify = (change: ConversationChange): void => {
  for (const listener of listeners) {
    listener(change);
  }
};

export const subscribeConversations = (listener: ConversationListener): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const migrateLegacyPlanSessionIfNeeded = (): void => {
  const isMigrated = getStorage().getItem(MIGRATION_KEY);
  if (isMigrated) return;

  const legacySession = readStorage<PlanSession | null>(LEGACY_SESSION_KEY, null);
  if (legacySession && legacySession.id && (legacySession.destination || (legacySession as any).destinationQuery)) {
    const title = legacySession.destination || (legacySession as any).destinationQuery;
    const now = legacySession.generatedAt || getUniqueNow();
    const convId = `conv-legacy-${legacySession.id}`;
    const newConv: Conversation = {
      id: convId,
      title,
      cityId: legacySession.cityId || "beijing",
      status: "saved",
      latestPlanSessionId: legacySession.id,
      createdAt: now,
      updatedAt: now,
      persistence: "local",
    };

    const convs = readStorage<Conversation[]>(CONV_KEY, []);
    if (!convs.some((c) => c.id === convId)) {
      convs.unshift(newConv);
      writeStorage(CONV_KEY, convs);
      // Migrate into trip as well
      tripService.createFromPlan(legacySession, convId);
    }
  }

  getStorage().setItem(MIGRATION_KEY, "true");
};

export const conversationService = {
  list(): Conversation[] {
    migrateLegacyPlanSessionIfNeeded();
    const convs = readStorage<Conversation[]>(CONV_KEY, []);
    return convs.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  },

  get(id: string): Conversation | undefined {
    migrateLegacyPlanSessionIfNeeded();
    const convs = readStorage<Conversation[]>(CONV_KEY, []);
    return convs.find((c) => c.id === id);
  },

  /**
   * Read-only helper for the "new conversation" action: returns the most
   * recent unused draft (default title, no messages) so repeated clicks
   * focus the existing draft instead of creating endless empty sessions.
   */
  findReusableDraft(): Conversation | undefined {
    const isDraftTitle = (title: string) => title.startsWith("新建") || title.startsWith("计划");
    return this.list().find(
      (conv) => conv.status === "planning" && isDraftTitle(conv.title) && this.getMessages(conv.id).length === 0,
    );
  },

  create(cityId: string, title?: string): Conversation {
    migrateLegacyPlanSessionIfNeeded();
    const now = getUniqueNow();
    const conv: Conversation = {
      id: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: title || "新建旅行对话",
      cityId,
      status: "planning",
      createdAt: now,
      updatedAt: now,
      persistence: "local",
    };

    const convs = readStorage<Conversation[]>(CONV_KEY, []);
    convs.unshift(conv);
    writeStorage(CONV_KEY, convs);
    notify({ type: "list", conversationId: conv.id });
    return conv;
  },

  rename(id: string, newTitle: string): Conversation | undefined {
    migrateLegacyPlanSessionIfNeeded();
    const convs = readStorage<Conversation[]>(CONV_KEY, []);
    const target = convs.find((c) => c.id === id);
    if (!target) return undefined;

    target.title = newTitle.trim() || target.title;
    target.updatedAt = getUniqueNow();
    writeStorage(CONV_KEY, convs);
    notify({ type: "list", conversationId: id });
    return target;
  },

  update(id: string, patch: Partial<Conversation>): Conversation | undefined {
    migrateLegacyPlanSessionIfNeeded();
    const convs = readStorage<Conversation[]>(CONV_KEY, []);
    const target = convs.find((c) => c.id === id);
    if (!target) return undefined;

    Object.assign(target, patch);
    target.updatedAt = getUniqueNow();
    writeStorage(CONV_KEY, convs);
    notify({ type: "list", conversationId: id });
    return target;
  },

  upsertFromCloud(conversation: Conversation): Conversation {
    migrateLegacyPlanSessionIfNeeded();
    const conversations = readStorage<Conversation[]>(CONV_KEY, []);
    const existing = conversations.find((item) => item.id === conversation.id);
    if (existing) {
      Object.assign(existing, conversation);
    } else {
      conversations.push(conversation);
    }
    writeStorage(CONV_KEY, conversations);
    notify({ type: "list", conversationId: conversation.id });
    return existing ?? conversation;
  },

  setLatestPlanSession(id: string, planSessionId: string): Conversation | undefined {
    return this.update(id, { latestPlanSessionId: planSessionId });
  },

  updatePlanningState(id: string, planningState: PlanningState, currentStep?: string): Conversation | undefined {
    const updated = this.update(id, { planningState, currentStep });
    if (updated) {
      void import("./cloudSyncService").then(({ cloudSyncService }) => {
        void cloudSyncService.pushConversationGraph(id);
      });
    }
    return updated;
  },

  delete(id: string): boolean {
    migrateLegacyPlanSessionIfNeeded();
    let convs = readStorage<Conversation[]>(CONV_KEY, []);
    const initialLen = convs.length;
    convs = convs.filter((c) => c.id !== id);
    if (convs.length === initialLen) return false;

    writeStorage(CONV_KEY, convs);

    // Delete associated messages
    let msgs = readStorage<ConversationMessage[]>(MSG_KEY, []);
    msgs = msgs.filter((m) => m.conversationId !== id);
    writeStorage(MSG_KEY, msgs);

    notify({ type: "list", conversationId: id });
    notify({ type: "messages", conversationId: id });
    return true;
  },

  removeMessage(id: string): boolean {
    migrateLegacyPlanSessionIfNeeded();
    const messages = readStorage<ConversationMessage[]>(MSG_KEY, []);
    const nextMessages = messages.filter((message) => message.id !== id);
    if (nextMessages.length === messages.length) return false;
    writeStorage(MSG_KEY, nextMessages);
    notify({ type: "messages" });
    return true;
  },

  rollbackConversationGraph(conversationId: string): void {
    // This is intentionally scoped to a just-created local graph. It never
    // touches plans, runs, or any unrelated conversation.
    this.delete(conversationId);
  },

  addMessage(msgInput: Omit<ConversationMessage, "id" | "createdAt"> & { id?: string; createdAt?: string }): ConversationMessage {
    migrateLegacyPlanSessionIfNeeded();
    const now = msgInput.createdAt ?? getUniqueNow();
    const message: ConversationMessage = {
      ...msgInput,
      id: msgInput.id ?? `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: now,
    };

    const msgs = readStorage<ConversationMessage[]>(MSG_KEY, []);
    const existing = msgs.find((item) => item.id === message.id);
    if (existing) return existing;
    msgs.push(message);
    writeStorage(MSG_KEY, msgs);

    // Update conversation updatedAt
    const convs = readStorage<Conversation[]>(CONV_KEY, []);
    const conv = convs.find((c) => c.id === msgInput.conversationId);
    if (conv) {
      conv.updatedAt = now;
      writeStorage(CONV_KEY, convs);
    }

    notify({ type: "messages", conversationId: msgInput.conversationId });
    notify({ type: "list", conversationId: msgInput.conversationId });

    // Background push to cloud if authenticated
    void import("./cloudSyncService").then(({ cloudSyncService }) => {
      void cloudSyncService.pushConversationGraph(msgInput.conversationId);
    });

    return message;
  },

  mergeMessages(messages: ConversationMessage[]): number {
    migrateLegacyPlanSessionIfNeeded();
    if (messages.length === 0) return 0;
    const localMessages = readStorage<ConversationMessage[]>(MSG_KEY, []);
    const byId = new Map(localMessages.map((message) => [message.id, message]));
    let merged = 0;
    for (const message of messages) {
      if (!byId.has(message.id)) merged += 1;
      byId.set(message.id, message);
    }
    writeStorage(MSG_KEY, [...byId.values()]);
    notify({ type: "messages" });
    return merged;
  },

  getMessages(conversationId: string): ConversationMessage[] {
    migrateLegacyPlanSessionIfNeeded();
    const msgs = readStorage<ConversationMessage[]>(MSG_KEY, []);
    return msgs
      .filter((m) => m.conversationId === conversationId)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  },

  async syncToCloud(conv: Conversation): Promise<Conversation> {
    if (!isSupabaseConfigured || !supabase) {
      return { ...conv, persistence: "local" };
    }
    const synced = await hybridStorageManager.safeDualWrite(
      "conversations",
      { id: conv.id, title: conv.title, cityId: conv.cityId },
      async () => {
        const { data, error } = await supabase!.from("conversations").upsert({
          id: conv.id,
          title: conv.title,
          city_id: conv.cityId,
          status: conv.status,
          latest_plan_session_id: conv.latestPlanSessionId,
          planning_state: conv.planningState || {},
          current_step: conv.currentStep || "understanding",
          updated_at: conv.updatedAt,
        }).select().single();

        if (error || !data) throw error || new Error("Failed to sync conversation");
        return true;
      },
    );

    return synced ? { ...conv, persistence: "supabase" } : { ...conv, persistence: "local" };
  },

  // Testing helpers
  _resetMemoryStore(): void {
    memoryStore = {};
    listeners.clear();
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.removeItem(CONV_KEY);
      window.localStorage.removeItem(MSG_KEY);
      window.localStorage.removeItem(LEGACY_SESSION_KEY);
      window.localStorage.removeItem(MIGRATION_KEY);
    }
  },

  _setLegacyPlanSession(session: PlanSession): void {
    writeStorage(LEGACY_SESSION_KEY, session);
  },

  _getLegacyPlanSession(): PlanSession | null {
    return readStorage<PlanSession | null>(LEGACY_SESSION_KEY, null);
  },
};
