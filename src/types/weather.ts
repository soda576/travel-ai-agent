export type WeatherCondition = "sunny" | "cloudy" | "rainy" | "hot" | "cold" | "windy" | "polluted";

export type WeatherInfo = {
  cityId: string;
  date: string;
  condition: WeatherCondition;
  description: string;
  temperatureC: number;
  minTemperatureC: number;
  maxTemperatureC: number;
  humidity: number;
  windLevel: string;
  airQuality: "优" | "良" | "轻度污染" | "中度污染";
  isOutdoorFriendly: boolean;
  needUmbrella: boolean;
  advice: string;
  source?: "amap" | "mock" | "unavailable";
  status?: "available" | "unavailable" | "error";
  unavailableReason?: string;
};
