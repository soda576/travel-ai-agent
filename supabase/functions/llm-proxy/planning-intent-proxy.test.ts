import { expect, it } from "vitest";
import { resolvePlanningIntentDecision } from "./planning-intent-proxy";

it("preserves a supported browser-supplied city without trusting arbitrary ids", () => {
  const decision = resolvePlanningIntentDecision(
    { intentText: "南锣鼓巷", cityId: "shanghai" },
    { type: "content", content: '{"destinationQuery":"南锣鼓巷","confidence":0.9}' },
  );

  expect(decision).toMatchObject({
    status: 200,
    body: { fallback: false, result: { cityId: "shanghai" } },
  });

  expect(resolvePlanningIntentDecision(
    { intentText: "南锣鼓巷", cityId: "../../users" },
    { type: "content", content: '{"destinationQuery":"南锣鼓巷","confidence":0.9}' },
  )).toMatchObject({ body: { result: { cityId: "beijing" } } });
});

it("returns an HTTP 200 rule fallback for malformed or invalid model output", () => {
  for (const content of ["not-json", '{"destinationQuery":""}']) {
    expect(resolvePlanningIntentDecision(
      { intentText: "我想去南锣鼓巷", cityId: "shanghai" },
      { type: "content", content },
    )).toMatchObject({
      status: 200,
      body: {
        fallback: true,
        result: {
          destinationQuery: "我想去南锣鼓巷",
          cityId: "shanghai",
          preferences: [],
          missingFields: ["companion", "budgetLevel"],
        },
      },
    });
  }
});

it("returns an HTTP 200 rule fallback when no key exists or the upstream fails", () => {
  for (const outcome of [
    { type: "missing-key" as const, error: "DeepSeek API key is not configured" },
    { type: "upstream-failure" as const, error: "LLM request failed" },
  ]) {
    expect(resolvePlanningIntentDecision(
      { intentText: "南锣鼓巷" },
      outcome,
    )).toMatchObject({
      status: 200,
      body: {
        fallback: true,
        result: { destinationQuery: "南锣鼓巷", cityId: "beijing" },
      },
    });
  }
});
