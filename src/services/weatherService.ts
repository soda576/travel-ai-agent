import type { WeatherInfo } from "../types/weather";
import { supabaseFunctionHeaders } from "./supabaseClient";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;

const scenarios: WeatherInfo[] = [
  {
    cityId: "beijing",
    date: new Date().toISOString().slice(0, 10),
    condition: "rainy",
    description: "小雨转阴",
    temperatureC: 23,
    minTemperatureC: 20,
    maxTemperatureC: 26,
    humidity: 74,
    windLevel: "2 级",
    airQuality: "良",
    isOutdoorFriendly: false,
    needUmbrella: true,
    advice: "今天不太适合长时间户外，优先选择美术馆、书店、手作或商圈内的轻路线。",
    source: "mock",
  },
  {
    cityId: "beijing",
    date: new Date().toISOString().slice(0, 10),
    condition: "cloudy",
    description: "多云，体感舒适",
    temperatureC: 25,
    minTemperatureC: 19,
    maxTemperatureC: 28,
    humidity: 46,
    windLevel: "3 级",
    airQuality: "优",
    isOutdoorFriendly: true,
    needUmbrella: false,
    advice: "很适合散步、Citywalk 和傍晚水岸路线，记得带一件薄外套。",
    source: "mock",
  },
  {
    cityId: "beijing",
    date: new Date().toISOString().slice(0, 10),
    condition: "hot",
    description: "晴热，午后偏晒",
    temperatureC: 34,
    minTemperatureC: 25,
    maxTemperatureC: 35,
    humidity: 42,
    windLevel: "2 级",
    airQuality: "良",
    isOutdoorFriendly: false,
    needUmbrella: false,
    advice: "午后不建议暴晒，适合上午公园或下午室内展览、咖啡和手作。",
    source: "mock",
  },
];

export const weatherService = {
  async getCurrentWeather(cityId: string): Promise<WeatherInfo> {
    if (apiBaseUrl) {
      try {
        const response = await fetch(`${apiBaseUrl}/amap-proxy?kind=weather&adcode=110000&extensions=base`, { headers: supabaseFunctionHeaders });
        const data = response.ok ? await response.json() : undefined;
        const live = data?.lives?.[0];
        if (live) {
          const temperature = Number(live.temperature ?? 24);
          const weather = String(live.weather ?? "多云");
          const isRisk = /雨|雪|霾|沙|尘|大风|高温/.test(weather) || temperature >= 32 || temperature <= 0;
          return {
            cityId,
            date: new Date().toISOString().slice(0, 10),
            condition: weather.includes("雨") ? "rainy" : temperature >= 32 ? "hot" : temperature <= 0 ? "cold" : "cloudy",
            description: weather,
            temperatureC: temperature,
            minTemperatureC: temperature - 3,
            maxTemperatureC: temperature + 3,
            humidity: Number(live.humidity ?? 50),
            windLevel: `${live.windpower ?? "2"} 级`,
            airQuality: "良",
            isOutdoorFriendly: !isRisk,
            needUmbrella: weather.includes("雨"),
            advice: isRisk ? "今天户外舒适度一般，建议优先选择室内路线或缩短户外停留。" : "今天适合轻松出门，可以安排散步、展览和顺路吃喝。",
            source: "amap",
            status: "available",
          };
        }
      } catch {
        // Continue with the local weather scenario below.
      }
    }
    const day = new Date().getDate();
    const weather = scenarios[day % scenarios.length] ?? scenarios[0];
    return { ...weather, cityId, source: "mock", status: "available" };
  },
  async getDailyForecast(cityId: string, date: string): Promise<WeatherInfo> {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
    if (apiBaseUrl) {
      try {
        const response = await fetch(`${apiBaseUrl}/amap-proxy?kind=weather&adcode=110000&extensions=all`, { headers: supabaseFunctionHeaders });
        const data = response.ok ? await response.json() : undefined;
        const cast = data?.forecasts?.[0]?.casts?.find((item: { date?: unknown }) => item.date === date);
        if (cast) {
          const dayTemperature = Number(cast.daytemp ?? cast.nighttemp ?? 24);
          const nightTemperature = Number(cast.nighttemp ?? cast.daytemp ?? dayTemperature);
          const weather = String(cast.dayweather ?? cast.nightweather ?? "天气待确认");
          const isRisk = /雨|雪|霾|沙|尘|大风|高温/.test(weather) || dayTemperature >= 32 || nightTemperature <= 0;
          return {
            cityId,
            date,
            condition: weather.includes("雨") ? "rainy" : dayTemperature >= 32 ? "hot" : nightTemperature <= 0 ? "cold" : "cloudy",
            description: weather,
            temperatureC: Math.round((dayTemperature + nightTemperature) / 2),
            minTemperatureC: nightTemperature,
            maxTemperatureC: dayTemperature,
            humidity: 0,
            windLevel: `${cast.daypower ?? cast.nightpower ?? "以服务为准"} 级`,
            airQuality: "良",
            isOutdoorFriendly: !isRisk,
            needUmbrella: /雨/.test(weather),
            advice: isRisk ? "该日期天气可能影响户外安排，请准备室内备选并临近出发再次确认。" : "该日期预报适合安排轻量户外活动，仍请临近出发再次确认。",
            source: "amap",
            status: "available",
          };
        }
        return unavailableForecast(cityId, date, `高德预报范围未覆盖 ${date}`);
      } catch {
        return unavailableForecast(cityId, date, "天气服务请求失败，未使用当前天气替代未来预报");
      }
    }
    if (date === today) {
      const current = await this.getCurrentWeather(cityId);
      return { ...current, date, status: "available" };
    }
    return unavailableForecast(cityId, date, "未配置天气服务，无法提供未来日期可靠预报");
  },
  isWeatherRisk(weather: WeatherInfo): boolean {
    return !weather.isOutdoorFriendly || weather.needUmbrella || weather.condition === "windy" || weather.airQuality.includes("污染");
  },
};

const unavailableForecast = (cityId: string, date: string, reason: string): WeatherInfo => ({
  cityId,
  date,
  condition: "cloudy",
  description: "暂无可靠预报",
  temperatureC: 0,
  minTemperatureC: 0,
  maxTemperatureC: 0,
  humidity: 0,
  windLevel: "未知",
  airQuality: "良",
  isOutdoorFriendly: false,
  needUmbrella: false,
  advice: reason,
  source: "unavailable",
  status: "unavailable",
  unavailableReason: reason,
});

export { unavailableForecast };
