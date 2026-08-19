import { beforeEach, describe, expect, it, vi } from "vitest";

const planningIntentMock = vi.hoisted(() => ({
  planningIntentService: { resolve: vi.fn() },
  resolve: vi.fn(),
  extractLocalPlanningIntent: vi.fn(),
  fallbackIntent: vi.fn(),
}));

vi.mock("./planningIntentService", () => planningIntentMock);

import { agentTools } from "./agentTools";

describe("agentTools intent routing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    planningIntentMock.extractLocalPlanningIntent.mockReturnValue(undefined);
    planningIntentMock.fallbackIntent.mockReturnValue({
      destinationQuery: "fallback",
      cityId: "beijing",
      preferences: [],
      missingFields: [],
      confidence: 0,
    });
    planningIntentMock.resolve.mockResolvedValue({
      destinationQuery: "故宫博物院",
      cityId: "beijing",
      preferences: [],
      missingFields: [],
      confidence: 0.9,
    });
    planningIntentMock.planningIntentService.resolve.mockResolvedValue({
      destinationQuery: "故宫博物院",
      cityId: "beijing",
      preferences: [],
      missingFields: [],
      confidence: 0.9,
    });
  });

  it("uses the planning intent service so generic prompts can reach the DeepSeek chain", async () => {
    await expect(agentTools.resolveIntent("北京故宫 半日游", "beijing")).resolves.toMatchObject({
      destinationQuery: "故宫博物院",
      confidence: 0.9,
    });

    expect(planningIntentMock.planningIntentService.resolve).toHaveBeenCalledWith("北京故宫 半日游", "beijing");
    expect(planningIntentMock.fallbackIntent).not.toHaveBeenCalled();
  });
});
