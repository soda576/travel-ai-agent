import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createPlanningIntentService, extractLocalPlanningIntent, planningIntentService } from "./planningIntentService";

const storage = new Map<string, string>();

beforeEach(() => {
  Object.defineProperty(globalThis, "window", { value: globalThis, configurable: true });
  Object.defineProperty(globalThis, "sessionStorage", {
    value: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
      clear: () => storage.clear(),
    },
    configurable: true,
  });
});

afterEach(() => {
  sessionStorage.clear();
});

describe("planningIntentService", () => {
  it("extracts a curated place from natural language without calling the LLM", async () => {
    let calls = 0;
    const service = createPlanningIntentService({
      apiBaseUrl: "https://example.supabase.co/functions/v1",
      fetcher: async () => {
        calls += 1;
        return new Response();
      },
    });

    await expect(service.resolve("我想去南锣鼓巷拍照", "beijing")).resolves.toMatchObject({
      destinationQuery: "南锣鼓巷",
      preferences: ["拍照"],
    });
    expect(calls).toBe(0);
  });

  it("maps generic two-person and budget phrases to supported planner values", () => {
    expect(extractLocalPlanningIntent("想去南锣鼓巷，两个人预算两百元拍照", "beijing")).toMatchObject({
      companion: "朋友",
      budgetLevel: "100to300",
      preferences: ["拍照"],
    });
  });

  it("uses authenticated structured intent requests only after local matching fails", async () => {
    let request: RequestInit | undefined;
    const service = createPlanningIntentService({
      apiBaseUrl: "https://example.supabase.co/functions/v1",
      headers: { apikey: "public-key", Authorization: "Bearer public-key" },
      fetcher: async (_url, init) => {
        request = init;
        return new Response(JSON.stringify({
          result: {
            destinationQuery: "北京天文馆",
            cityId: "beijing",
            preferences: ["小众"],
            missingFields: ["budgetLevel"],
            confidence: 0.9,
          },
        }));
      },
    });

    await expect(service.resolve("想找一个冷门的星空场馆", "beijing")).resolves.toMatchObject({
      destinationQuery: "北京天文馆",
      preferences: ["小众"],
    });
    expect(request?.headers).toMatchObject({ apikey: "public-key", Authorization: "Bearer public-key" });
    expect(request?.body).toBe(JSON.stringify({
      action: "planning-intent",
      provider: "deepseek",
      intentText: "想找一个冷门的星空场馆",
      cityId: "beijing",
    }));
  });

  it("keeps simple fields in the rule fallback when the intent proxy is unavailable", async () => {
    const service = createPlanningIntentService({
      apiBaseUrl: "https://example.supabase.co/functions/v1",
      fetcher: async () => new Response("", { status: 500 }),
    });

    await expect(service.resolve("想去一处人少的展馆，两个人预算两百元", "beijing")).resolves.toMatchObject({
      companion: "朋友",
      budgetLevel: "100to300",
      preferences: ["避开人多"],
      missingFields: ["date"],
    });
  });

  it("does not persist an unresolved raw fallback as a pending intent", async () => {
    const rawInput = "想去一处人少的展馆，两个人预算两百元";
    const service = createPlanningIntentService({
      apiBaseUrl: "https://example.supabase.co/functions/v1",
      fetcher: async () => new Response("", { status: 500 }),
    });

    service.savePending(await service.resolve(rawInput, "beijing"));

    expect(sessionStorage.getItem("travel.pendingPlanningIntent")).toBeNull();
  });

  it("stores and consumes structured intent only once without preserving raw input", () => {
    const pendingIntent = {
      destinationQuery: "南锣鼓巷",
      cityId: "beijing",
      preferences: [],
      missingFields: [],
      confidence: 1,
      rawInput: "我想去南锣鼓巷拍照",
    };
    planningIntentService.savePending(pendingIntent);

    expect(sessionStorage.getItem("travel.pendingPlanningIntent")).not.toContain("我想去南锣鼓巷拍照");
    expect(planningIntentService.consumePending()).toMatchObject({ destinationQuery: "南锣鼓巷" });
    expect(planningIntentService.consumePending()).toBeUndefined();
  });
});
