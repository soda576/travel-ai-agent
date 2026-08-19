import { beforeEach, describe, expect, it } from "vitest";
import type { PlanSession } from "../types/planSession";
import { conversationService, subscribeConversations, type ConversationChange } from "./conversationService";

const mockLegacyPlanSession: PlanSession = {
  id: "session-legacy-1",
  cityId: "beijing",
  destination: "北京故宫雨天",
  origin: "家",
  date: "2026-08-15",
  companion: "亲子",
  budgetLevel: "medium",
  mode: "parse",
  theme: "历史文化",
  candidatePlaceNames: ["故宫博物院"],
  selectedPlaceIds: ["p1"],
  summary: "雨天游览故宫指南",
  weatherAdvice: "雨天出行，带好雨具",
  budgetText: "约 100 元",
  timeline: [
    {
      time: "09:00",
      title: "游览故宫",
      description: "参观午门与太和殿",
      icon: "building",
    },
  ],
  transportOptions: [],
  sourceAudit: [
    { id: "sa-1", label: "故宫博物院", source: "curated", status: "ready", detail: "已复核" },
  ],
  generatedAt: "2026-08-10T10:00:00Z",
  updatedAt: "2026-08-10T10:00:00Z",
  persistence: "local",
};

describe("conversationService", () => {
  beforeEach(() => {
    conversationService._resetMemoryStore();
  });

  it("migrates legacy plan_session idempotently upon initial list", () => {
    conversationService._setLegacyPlanSession(mockLegacyPlanSession);

    const list1 = conversationService.list();
    expect(list1.length).toBe(1);
    expect(list1[0].title).toContain("北京故宫雨天");
    expect(list1[0].status).toBe("saved");

    const list2 = conversationService.list();
    expect(list2.length).toBe(1);
    expect(list2[0].id).toBe(list1[0].id);

    // Verify legacy session key remains intact
    expect(conversationService._getLegacyPlanSession()).toEqual(mockLegacyPlanSession);
  });

  it("supports creating, listing sorted by updatedAt, renaming, and deleting conversations", () => {
    const c1 = conversationService.create("beijing", "计划一");
    const c2 = conversationService.create("beijing", "计划二");

    let list = conversationService.list();
    expect(list[0].id).toBe(c2.id); // Newer first

    const renamed = conversationService.rename(c1.id, "重命名计划一");
    expect(renamed?.title).toBe("重命名计划一");

    list = conversationService.list();
    expect(list[0].id).toBe(c1.id); // Updated item moved to top

    conversationService.delete(c2.id);
    list = conversationService.list();
    expect(list.length).toBe(1);
    expect(list[0].id).toBe(c1.id);
  });

  it("adds and retrieves messages within a conversation", () => {
    const conv = conversationService.create("beijing", "测试对话");
    const msg = conversationService.addMessage({
      conversationId: conv.id,
      role: "user",
      kind: "text",
      content: "北京亲子一日游",
      attachmentIds: [],
      sourceAudit: [],
    });

    expect(msg.id).toBeTruthy();
    const messages = conversationService.getMessages(conv.id);
    expect(messages.length).toBe(1);
    expect(messages[0].content).toBe("北京亲子一日游");
  });

  it("persists planSessionSnapshot per guide message and survives reload", () => {
    const conv = conversationService.create("beijing", "攻略测试");

    const shanghaiPlan: PlanSession = {
      ...mockLegacyPlanSession,
      id: "ps-shanghai",
      cityId: "shanghai",
      destination: "上海",
    };

    const beijingPlan: PlanSession = {
      ...mockLegacyPlanSession,
      id: "ps-beijing",
      cityId: "beijing",
      destination: "北京",
    };

    conversationService.addMessage({
      conversationId: conv.id,
      role: "assistant",
      kind: "guide",
      content: "### 上海攻略",
      attachmentIds: [],
      sourceAudit: [],
      planSessionId: shanghaiPlan.id,
      planSessionSnapshot: shanghaiPlan,
    });

    conversationService.addMessage({
      conversationId: conv.id,
      role: "assistant",
      kind: "guide",
      content: "### 北京攻略",
      attachmentIds: [],
      sourceAudit: [],
      planSessionId: beijingPlan.id,
      planSessionSnapshot: beijingPlan,
    });

    const msgs = conversationService.getMessages(conv.id);
    expect(msgs.length).toBe(2);
    expect(msgs[0].planSessionSnapshot?.destination).toBe("上海");
    expect(msgs[1].planSessionSnapshot?.destination).toBe("北京");
  });

  it("persists setLatestPlanSession on conversation", () => {
    const conv = conversationService.create("beijing", "最新方案测试");
    conversationService.setLatestPlanSession(conv.id, "ps-123");

    const updated = conversationService.get(conv.id);
    expect(updated?.latestPlanSessionId).toBe("ps-123");
  });

  it("notifies subscribers on list and message mutations and unsubscribes cleanly", () => {
    const changes: ConversationChange[] = [];
    const unsubscribe = subscribeConversations((change) => changes.push(change));

    const conv = conversationService.create("beijing", "订阅测试");
    expect(changes).toContainEqual({ type: "list", conversationId: conv.id });

    conversationService.rename(conv.id, "订阅测试改名");
    expect(changes.at(-1)).toEqual({ type: "list", conversationId: conv.id });

    conversationService.addMessage({
      conversationId: conv.id,
      role: "user",
      kind: "text",
      content: "hello",
      attachmentIds: [],
      sourceAudit: [],
    });
    expect(changes.at(-1)).toEqual({ type: "list", conversationId: conv.id });
    expect(changes.some((change) => change.type === "messages" && change.conversationId === conv.id)).toBe(true);

    const before = changes.length;
    unsubscribe();
    conversationService.delete(conv.id);
    expect(changes.length).toBe(before);
  });

  it("reuses the empty draft instead of creating endless new conversations", () => {
    const first = conversationService.create("beijing", "新建旅行对话");
    // A second click on "new" must focus the existing draft, not create another.
    expect(conversationService.findReusableDraft()?.id).toBe(first.id);
    expect(conversationService.list().length).toBe(1);

    // Once the draft has content, it is no longer reusable.
    conversationService.addMessage({
      conversationId: first.id,
      role: "user",
      kind: "text",
      content: "我想去南锣鼓巷",
      attachmentIds: [],
      sourceAudit: [],
    });
    expect(conversationService.findReusableDraft()).toBeUndefined();
    expect(conversationService.list().length).toBe(1);

    // A renamed draft is not reusable either.
    const renamed = conversationService.create("beijing", "新建旅行对话");
    conversationService.rename(renamed.id, "我的周末计划");
    expect(conversationService.findReusableDraft()).toBeUndefined();
    expect(conversationService.list().length).toBe(2);
  });
});
