import { describe, expect, it } from "vitest";
import { runProgressivePlanningTurn } from "./progressivePlanningService";
import { createEmptyPlanningState } from "../types/planningState";

describe("progressive planning P0 contract", () => {
  it("asks for party size before producing a guide", () => {
    const result = runProgressivePlanningTurn({
      conversationId: "conv-p0",
      messageId: "msg-p0",
      text: "我想去南锣鼓巷",
      attachmentIds: [],
      cityId: "beijing",
      action: { type: "message", text: "我想去南锣鼓巷" },
    });

    expect(result.version).toBe("agent-turn.v2");
    expect(result.kind).toBe("clarification");
    if (result.kind === "clarification") {
      expect(result.question.field).toBe("partySize");
      expect(result.planningState.confirmed).toBe(false);
    }
    expect(result.kind).not.toBe("guide");
  });

  it("keeps a complete plan at confirmation until the explicit confirm action", () => {
    const planningState = {
      ...createEmptyPlanningState(),
      destination: "南锣鼓巷",
      partySize: "twoToThree" as const,
      startDate: "2026-08-15",
      endDate: "2026-08-16",
      origin: "北京站",
      originPoint: { lat: 39.9042, lng: 116.427, label: "北京站", source: "amap" as const },
      transportMode: "transit" as const,
      budgetLevel: "100to300" as const,
      pace: "balanced" as const,
    };

    const confirmation = runProgressivePlanningTurn({
      conversationId: "conv-p0-complete",
      messageId: "msg-p0-complete",
      text: "",
      attachmentIds: [],
      cityId: "beijing",
      planningState,
      action: { type: "message", text: "" },
    });
    expect(confirmation.kind).toBe("confirmation");
    expect(confirmation.kind).not.toBe("guide");

    const guide = runProgressivePlanningTurn({
      conversationId: "conv-p0-complete",
      messageId: "msg-p0-confirm",
      text: "确认并生成攻略",
      attachmentIds: [],
      cityId: "beijing",
      planningState: confirmation.planningState,
      action: { type: "confirm" },
    });
    expect(guide.kind).toBe("guide");
    if (guide.kind === "guide") {
      expect(guide.planningState.confirmed).toBe(true);
      expect(guide.planSession.destination).toBe("南锣鼓巷");
    }
  });

  it("progresses one selected option without asking for the same field again", () => {
    const first = runProgressivePlanningTurn({
      conversationId: "conv-p0-select",
      messageId: "msg-p0-select-1",
      text: "我想去南锣鼓巷",
      attachmentIds: [],
      cityId: "beijing",
      action: { type: "message", text: "我想去南锣鼓巷" },
    });
    expect(first.kind).toBe("clarification");
    const next = runProgressivePlanningTurn({
      conversationId: "conv-p0-select",
      messageId: "msg-p0-select-2",
      text: "2–3 人",
      attachmentIds: [],
      cityId: "beijing",
      planningState: first.planningState,
      action: { type: "select", field: "partySize", value: "twoToThree" },
    });
    expect(next.kind).toBe("clarification");
    if (next.kind === "clarification") expect(next.question.field).toBe("dateRange");
  });

  it("merges free-text corrections into the existing state without losing confirmed fields", () => {
    const state = {
      ...createEmptyPlanningState(),
      destination: "南锣鼓巷",
      partySize: "twoToThree" as const,
      origin: "国贸",
      originPoint: { lat: 39.9, lng: 116.46, source: "amap" as const },
      transportMode: "transit" as const,
    };
    const result = runProgressivePlanningTurn({
      conversationId: "conv-p0-edit",
      messageId: "msg-p0-edit",
      text: "改成周日，预算提高到 500",
      attachmentIds: [],
      cityId: "beijing",
      planningState: state,
      action: { type: "message", text: "改成周日，预算提高到 500" },
    }, { now: new Date("2026-08-13T02:00:00Z") });
    expect(result.planningState.destination).toBe("南锣鼓巷");
    expect(result.planningState.partySize).toBe("twoToThree");
    expect(result.planningState.budgetLevel).toBe("300to500");
    expect(result.planningState.startDate).toBe("2026-08-16");
  });

  it("treats budget, pace, and preferences as optional confirmation choices", () => {
    const state = {
      ...createEmptyPlanningState(),
      destination: "南锣鼓巷",
      partySize: "twoToThree" as const,
      startDate: "2026-08-15",
      endDate: "2026-08-15",
      origin: "北京站",
      originPoint: { lat: 39.9042, lng: 116.427, source: "amap" as const },
      transportMode: "transit" as const,
    };
    const confirmation = runProgressivePlanningTurn({
      conversationId: "conv-p0-optional",
      messageId: "msg-p0-optional",
      text: "",
      attachmentIds: [],
      cityId: "beijing",
      planningState: state,
      action: { type: "message", text: "" },
    });
    expect(confirmation.kind).toBe("confirmation");
    if (confirmation.kind === "confirmation") {
      expect(confirmation.planningState.missingFields).toEqual([]);
    }

    const budgetQuestion = runProgressivePlanningTurn({
      conversationId: "conv-p0-optional",
      messageId: "msg-p0-optional-edit",
      text: "",
      attachmentIds: [],
      cityId: "beijing",
      planningState: confirmation.planningState,
      action: { type: "edit", field: "budgetLevel" },
    });
    expect(budgetQuestion.kind).toBe("clarification");
    if (budgetQuestion.kind === "clarification") expect(budgetQuestion.question.field).toBe("budgetLevel");
  });

  it("treats continuation text as resume and never replaces the destination", () => {
    const state = {
      ...createEmptyPlanningState(),
      destination: "南锣鼓巷",
      partySize: "twoToThree" as const,
    };
    const result = runProgressivePlanningTurn({
      conversationId: "conv-p0-resume",
      messageId: "msg-p0-resume",
      text: "继续",
      attachmentIds: [],
      cityId: "beijing",
      planningState: state,
      action: { type: "message", text: "继续" },
    });

    expect(result.planningState.destination).toBe("南锣鼓巷");
    expect(result.kind).toBe("clarification");
    if (result.kind === "clarification") expect(result.question.field).toBe("dateRange");
  });
});
