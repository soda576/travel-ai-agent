import { describe, expect, it } from "vitest";
import type { AgentQuestion } from "../../types/agent";
import { mergeAgentEvent } from "./TravelChat";
import { formatAgentActionValue, shouldRenderClarificationText } from "./AgentTurnMessage";

describe("TravelChat V2 execution boundaries", () => {
  it("keeps one authoritative generation event without manufacturing other stages", () => {
    const next = mergeAgentEvent([], {
      id: "remote-planning",
      runId: "edge-run-1",
      sequence: 1,
      stage: "planning",
      label: "检索攻略来源",
      detail: "等待真实服务返回",
      source: "deepseek",
      status: "running",
      startedAt: "2026-08-11T00:00:00.000Z",
    });

    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({
      id: "remote-planning",
      status: "running",
    });
  });

  it("does not repeat the same clarification prompt above its option card", () => {
    expect(shouldRenderClarificationText("这次几个人出行？", "这次几个人出行？")).toBe(false);
    expect(shouldRenderClarificationText("请先补充人数。", "这次几个人出行？")).toBe(true);
  });

  it("shows option labels instead of internal action values in the chat", () => {
    const question: AgentQuestion = {
      field: "partySize",
      type: "single-select",
      prompt: "这次几个人出行？",
      options: [{ value: "twoToThree", label: "2–3 人" }],
    };
    expect(formatAgentActionValue(question, "twoToThree")).toBe("2–3 人");
    expect(formatAgentActionValue(question, ["twoToThree"])).toBe("2–3 人");
  });
});
