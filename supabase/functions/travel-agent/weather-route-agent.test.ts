import { describe, expect, it, vi } from "vitest";
import { runWeatherAndRouteAgent } from "./weather-route-agent";
import { emptyPlanningState } from "./contracts";

describe("Weather and Route Agent", () => {
  it("returns requested-date casts and a live route only for real AMap endpoints", async () => {
    const state = {
      ...emptyPlanningState(),
      startDate: "2099-01-01",
      endDate: "2099-01-02",
      originPoint: { lat: 39.9042, lng: 116.427, source: "amap" as const, label: "北京站" },
      transportMode: "transit" as const,
    };
    const gateway = vi.fn(async (kind: string) => kind === "weather"
      ? { ok: true, body: { forecasts: [{ casts: [{ date: "2099-01-01", dayweather: "晴", daytemp: "18", nighttemp: "4" }] }] } }
      : { ok: true, body: { route: { transits: [{ duration: "1800", distance: "8000", cost: "4" }] } } });
    const result = await runWeatherAndRouteAgent(state, { lat: 39.925, lng: 116.396, source: "amap", label: "南锣鼓巷" }, "beijing", gateway);
    expect(result.weatherByDate[0]).toMatchObject({ date: "2099-01-01", status: "available", source: "amap" });
    expect(result.weatherByDate[1]).toMatchObject({ date: "2099-01-02", status: "forecast-unavailable", source: "unavailable" });
    expect(result.routes[0]).toMatchObject({ source: "amap", mode: "subway" });
    expect(result.mapState).toBe("live");
  });

  it("does not call a route provider with estimated endpoints", async () => {
    const state = { ...emptyPlanningState(), transportMode: "driving" as const, originPoint: { lat: 1, lng: 1, source: "mock" as const } };
    const gateway = vi.fn(async () => ({ ok: true, body: {} }));
    const result = await runWeatherAndRouteAgent(state, { lat: 2, lng: 2, source: "amap" }, "beijing", gateway);
    expect(result.routes).toEqual([]);
    expect(result.mapState).toBe("estimated");
    expect(gateway).not.toHaveBeenCalledWith("route", expect.anything());
  });
});
