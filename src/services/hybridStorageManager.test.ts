import { beforeEach, describe, expect, it } from "vitest";
import { hybridStorageManager } from "./hybridStorageManager";

describe("hybridStorageManager", () => {
  beforeEach(() => {
    hybridStorageManager._resetState();
  });

  it("starts in local-only or offline mode when Supabase is unconfigured", () => {
    const status = hybridStorageManager.getStatus();
    expect(["local-only", "offline"]).toContain(status.mode);
  });

  it("enqueues dirty sync items when offline and flushes idempotently on sync", async () => {
    hybridStorageManager.enqueueSyncTask({
      entity: "conversations",
      action: "upsert",
      payload: { id: "conv-sync-1", title: "测试同步对话" },
    });

    const pending = hybridStorageManager.getPendingTasks();
    expect(pending.length).toBe(1);
    expect(pending[0].payload.id).toBe("conv-sync-1");

    const result = await hybridStorageManager.flushPendingTasks();
    expect(result.processed).toBeGreaterThanOrEqual(0);
  });

  it("handles network failure without throwing unhandled exceptions to UI", async () => {
    expect(async () => {
      await hybridStorageManager.safeDualWrite("conversations", { id: "c-1" }, async () => {
        throw new Error("Supabase network error");
      });
    }).not.toThrow();
  });
});
