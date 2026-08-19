import { beforeEach, describe, expect, it } from "vitest";
import type { Place } from "../types/place";
import { conversationService } from "./conversationService";
import { ExplorePlanningHandoffError, startExplorePlanning } from "./explorePlanningHandoffService";

const forbiddenCity: Place = {
  id: "amap-forbidden-city",
  name: "故宫博物院",
  cityId: "beijing",
  district: "东城区",
  address: "北京市东城区景山前街4号",
  lat: 39.9163,
  lng: 116.3972,
  categories: ["博物馆"],
  tags: ["历史"],
  description: "测试地点",
  recommendation: "测试推荐",
  bestFor: ["朋友"],
  suitableWeather: ["晴天"],
  suitableTime: ["上午"],
  estimatedDurationHours: 3,
  estimatedCostLevel: "medium",
  estimatedCostText: "以现场为准",
  indoorOutdoor: "mixed",
  crowdLevel: "high",
  reservationRequired: true,
  openingHoursText: "以官方公告为准",
  curationStatus: "amapCandidate",
  verificationSource: "amap POI",
};

describe("explore planning handoff", () => {
  beforeEach(() => conversationService._resetMemoryStore());

  it("creates a fresh clarification conversation without changing the old conversation", () => {
    const old = conversationService.create("beijing", "旧会话");
    conversationService.addMessage({
      conversationId: old.id,
      role: "user",
      kind: "text",
      content: "旧会话内容",
      attachmentIds: [],
      sourceAudit: [],
    });

    const result = startExplorePlanning({ place: forbiddenCity, cityId: "beijing" });
    const next = conversationService.get(result.conversationId);
    const oldMessages = conversationService.getMessages(old.id);
    const nextMessages = conversationService.getMessages(result.conversationId);

    expect(result.conversationId).not.toBe(old.id);
    expect(oldMessages.map((message) => message.content)).toEqual(["旧会话内容"]);
    expect(next?.title).toBe("故宫博物院");
    expect(next?.planningState).toMatchObject({
      destination: "故宫博物院",
      destinationCandidateId: "amap-forbidden-city",
      destinationPoint: { lat: 39.9163, lng: 116.3972, source: "amap" },
    });
    expect(nextMessages).toHaveLength(2);
    expect(nextMessages[0]).toMatchObject({ role: "user", kind: "text", content: "我想去故宫博物院" });
    expect(nextMessages[1]).toMatchObject({ role: "assistant", kind: "question" });
    expect(nextMessages[1].structuredPayload).toMatchObject({ kind: "clarification", question: { field: "partySize" } });
  });

  it("rolls back only the new conversation graph when its assistant message cannot be written", () => {
    const old = conversationService.create("beijing", "旧会话");
    conversationService.addMessage({
      conversationId: old.id,
      role: "user",
      kind: "text",
      content: "旧内容",
      attachmentIds: [],
      sourceAudit: [],
    });
    const originalAddMessage = conversationService.addMessage;
    let calls = 0;
    conversationService.addMessage = ((input) => {
      calls += 1;
      if (calls === 2) throw new Error("assistant write failed");
      return originalAddMessage.call(conversationService, input);
    }) as typeof conversationService.addMessage;

    try {
      expect(() => startExplorePlanning({ place: forbiddenCity, cityId: "beijing" })).toThrow(ExplorePlanningHandoffError);
    } finally {
      conversationService.addMessage = originalAddMessage;
    }

    expect(conversationService.list().map((conversation) => conversation.id)).toEqual([old.id]);
    expect(conversationService.getMessages(old.id).map((message) => message.content)).toEqual(["旧内容"]);
  });
});
