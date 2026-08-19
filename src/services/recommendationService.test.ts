import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ generateGuide: vi.fn() }));

vi.mock("./aiService", () => ({ aiService: { generateGuide: mocks.generateGuide } }));
vi.mock("./weatherService", () => ({
  weatherService: {
    getDailyForecast: vi.fn().mockResolvedValue({ advice: "适合出门", source: "mock", isOutdoorFriendly: true, needUmbrella: false, condition: "cloudy", airQuality: "优" }),
    isWeatherRisk: vi.fn().mockReturnValue(false),
  },
}));
vi.mock("./mapService", () => ({
  mapService: {
    geocode: vi.fn().mockResolvedValue({ lat: 39.9, lng: 116.4, source: "mock" }),
    getTransitRoute: vi.fn().mockResolvedValue([]),
    getDrivingRoute: vi.fn().mockResolvedValue([]),
    getWalkingRoute: vi.fn().mockResolvedValue([]),
  },
}));
vi.mock("./placeService", () => ({
  placeService: {
    nearbyPlaces: vi.fn().mockReturnValue([]),
    findIndoorAlternative: vi.fn().mockReturnValue(undefined),
  },
}));
vi.mock("./storageService", () => ({ storageService: { getVisits: vi.fn().mockReturnValue([]) } }));

import { recommendationService } from "./recommendationService";

const place = {
  id: "nanluoguxiang",
  name: "南锣鼓巷",
  cityId: "beijing",
  address: "北京市东城区南锣鼓巷",
  tags: ["拍照"],
  recommendation: "适合胡同漫步。",
  indoorOutdoor: "outdoor",
  reservationRequired: false,
};

beforeEach(() => mocks.generateGuide.mockReset());

describe("recommendationService.buildGuide", () => {
  it("marks rule output when the LLM falls back", async () => {
    mocks.generateGuide.mockResolvedValue(undefined);

    await expect(recommendationService.buildGuide(place as never, "北京站", "2026-08-10", {
      companion: "朋友",
      budgetLevel: "100to300",
      preferences: ["拍照"],
    })).resolves.toMatchObject({ generationSource: "rules" });
  });

  it("marks validated LLM output when it is used", async () => {
    mocks.generateGuide.mockResolvedValue({
      timeline: [{ time: "13:00", title: "抵达", description: "开始游览", icon: "MapPin" }],
      mapPoints: [],
      pitfalls: [],
      weatherAdvice: "适合出门",
    });

    await expect(recommendationService.buildGuide(place as never, "北京站", "2026-08-10", {
      companion: "朋友",
      budgetLevel: "100to300",
      preferences: ["拍照"],
    })).resolves.toMatchObject({ generationSource: "ai" });
  });
});
