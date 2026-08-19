import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { DetailedGuide } from "../../types/detailedGuide";
import DetailedGuideCard from "./DetailedGuideCard";

const createGuide = (weather: DetailedGuide["days"][number]["weather"]): DetailedGuide => ({
  schemaVersion: "detailed-guide.v1",
  overview: "故宫一日攻略",
  confirmedInputs: {
    destination: "故宫博物院",
    startDate: weather.date,
    endDate: weather.date,
    partySize: "2–3 人",
    origin: "北京站",
    transportMode: "公共交通",
    budgetLevel: "100–300 元",
    preferences: [],
  },
  reservationChecklist: [],
  days: [{ date: weather.date, title: "故宫行程", weather, segments: [] }],
  diningAreaAdvice: [],
  budgetBreakdown: [],
  alternatives: [],
  pitfalls: [],
  map: { state: "unavailable", note: "测试", routes: [] },
  sourceAudit: [],
  generatedAt: "2026-08-14T00:00:00.000Z",
});

describe("DetailedGuideCard weather presentation", () => {
  it("shows verified forecast condition, temperature range and provider", () => {
    const html = renderToStaticMarkup(<DetailedGuideCard guide={createGuide({
      date: "2026-08-15",
      status: "available",
      description: "雷阵雨",
      minTemperatureC: 23,
      maxTemperatureC: 30,
      advice: "准备室内备选并临近出发再次确认。",
      source: "amap",
    } as DetailedGuide["days"][number]["weather"])} />);

    expect(html).toContain("雷阵雨");
    expect(html).toContain("23–30°C");
    expect(html).toContain("高德天气");
  });

  it("explains that an uncovered future date is not replaced with current weather", () => {
    const html = renderToStaticMarkup(<DetailedGuideCard guide={createGuide({
      date: "2026-08-19",
      status: "forecast-unavailable",
      advice: "该日期超出供应商预报范围或服务未返回，不用当前天气代替。",
      source: "unavailable",
    })} />);

    expect(html).toContain("暂未覆盖该日期");
    expect(html).toContain("不用当前天气代替");
  });

  it("renders display labels instead of protocol enums for confirmed inputs", () => {
    const guide = createGuide({
      date: "2026-08-15",
      status: "available",
      description: "晴",
      minTemperatureC: 20,
      maxTemperatureC: 28,
      advice: "适合出行",
      source: "amap",
    } as DetailedGuide["days"][number]["weather"]);
    guide.confirmedInputs.partySize = "twoToThree";
    guide.confirmedInputs.transportMode = "transit";

    const html = renderToStaticMarkup(<DetailedGuideCard guide={guide} />);
    expect(html).toContain("2–3 人");
    expect(html).toContain("公共交通");
    expect(html).not.toContain("twoToThree");
    expect(html).not.toContain(">transit<");
    expect(html).not.toContain("transit");
  });
});
