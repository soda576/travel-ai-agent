import { describe, expect, it } from "vitest";
import { buildSerpApiSearchUrl, buildSerperSearchPayload, buildTavilySearchPayload, getTavilyFailureReason, getTavilyMode } from "./provider";

it("builds a bounded Chinese Serper search payload", () => {
  expect(buildSerperSearchPayload("北京 南锣鼓巷 攻略")).toEqual({
    q: "北京 南锣鼓巷 攻略",
    gl: "cn",
    hl: "zh-cn",
    num: 5,
  });
});

it("builds a Chinese Google SerpAPI request with the server-side key", () => {
  const url = new URL(buildSerpApiSearchUrl("北京 南锣鼓巷 攻略", "secret"));

  expect(url.origin).toBe("https://serpapi.com");
  expect(url.searchParams.get("api_key")).toBe("secret");
  expect(url.searchParams.get("engine")).toBe("google");
  expect(url.searchParams.get("gl")).toBe("cn");
  expect(url.searchParams.get("hl")).toBe("zh-cn");
});

describe("getTavilyMode", () => {
  it("distinguishes a disabled provider from a missing provider key", () => {
    expect(getTavilyMode(undefined, undefined)).toBe("provider-not-configured");
    expect(getTavilyMode("tavily", undefined)).toBe("api-key-not-configured");
    expect(getTavilyMode("tavily", "key")).toBe("ready");
  });
});

it("reports an upstream HTTP status without exposing provider content", () => {
  expect(getTavilyFailureReason(401)).toBe("tavily-http-401");
  expect(getTavilyFailureReason()).toBe("tavily-request-failed");
});

it("does not request the account-restricted safe-search option", () => {
  expect(buildTavilySearchPayload("北京 南锣鼓巷 周末 攻略")).toEqual({
    query: "北京 南锣鼓巷 周末 攻略",
    search_depth: "basic",
    max_results: 5,
    include_answer: false,
    include_raw_content: false,
    include_images: false,
  });
});
