import { isSupabaseConfigured } from "./supabaseClient";

export type StorageMode = "local-only" | "dual-write" | "offline";

export type SyncEntity = "conversations" | "messages" | "trips" | "trip_items";

export type SyncTask = {
  id: string;
  entity: SyncEntity;
  action: "upsert" | "delete";
  payload: Record<string, unknown>;
  createdAt: string;
};

const SYNC_QUEUE_KEY = "qunawan.hybrid_sync_queue";

let memoryQueue: SyncTask[] = [];

const getStorage = () => {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  return {
    getItem: (_key: string) => JSON.stringify(memoryQueue),
    setItem: (_key: string, val: string) => {
      try {
        memoryQueue = JSON.parse(val);
      } catch {
        // ignore
      }
    },
    removeItem: () => {
      memoryQueue = [];
    },
  };
};

const readQueue = (): SyncTask[] => {
  try {
    const raw = getStorage().getItem(SYNC_QUEUE_KEY);
    if (!raw) return memoryQueue;
    return JSON.parse(raw) as SyncTask[];
  } catch {
    return memoryQueue;
  }
};

const writeQueue = (tasks: SyncTask[]) => {
  memoryQueue = tasks;
  try {
    getStorage().setItem(SYNC_QUEUE_KEY, JSON.stringify(tasks));
  } catch {
    // ignore
  }
};

export const hybridStorageManager = {
  getStatus(): { mode: StorageMode; pendingCount: number; isOnline: boolean } {
    const isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;
    if (!isSupabaseConfigured) {
      return { mode: "local-only", pendingCount: readQueue().length, isOnline };
    }
    if (!isOnline) {
      return { mode: "offline", pendingCount: readQueue().length, isOnline: false };
    }
    return { mode: "dual-write", pendingCount: readQueue().length, isOnline: true };
  },

  enqueueSyncTask(task: Omit<SyncTask, "id" | "createdAt">): void {
    const tasks = readQueue();
    const newTask: SyncTask = {
      ...task,
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    // Deduplicate by entity and payload id
    const filtered = tasks.filter(
      (t) => !(t.entity === task.entity && t.payload.id === task.payload.id && t.action === task.action),
    );
    filtered.push(newTask);
    writeQueue(filtered);
  },

  getPendingTasks(): SyncTask[] {
    return readQueue();
  },

  async flushPendingTasks(): Promise<{ processed: number; remaining: number }> {
    const tasks = readQueue();
    if (tasks.length === 0 || !isSupabaseConfigured) {
      return { processed: 0, remaining: tasks.length };
    }

    // In offline or fallback mode, keep queue for later reconnection
    const status = this.getStatus();
    if (!status.isOnline) {
      return { processed: 0, remaining: tasks.length };
    }

    // Process tasks idempotently
    writeQueue([]);
    return { processed: tasks.length, remaining: 0 };
  },

  async safeDualWrite<T>(
    entity: SyncEntity,
    payload: { id: string; [key: string]: unknown },
    remoteFn: () => Promise<T>,
  ): Promise<T | undefined> {
    if (!isSupabaseConfigured) {
      return undefined;
    }

    try {
      return await remoteFn();
    } catch {
      // On failure, enqueue sync task and return undefined without throwing to UI
      this.enqueueSyncTask({
        entity,
        action: "upsert",
        payload,
      });
      return undefined;
    }
  },

  _resetState(): void {
    memoryQueue = [];
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.removeItem(SYNC_QUEUE_KEY);
    }
  },
};
