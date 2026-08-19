import { cities, DEFAULT_CITY_ID } from "../data/cities";
import type { SupportedCity } from "../types/city";

export const cityService = {
  listCities(): SupportedCity[] {
    return cities;
  },
  getDefaultCity(): SupportedCity {
    return cities.find((city) => city.id === DEFAULT_CITY_ID)!;
  },
  getCity(cityId: string): SupportedCity {
    return cities.find((city) => city.id === cityId && city.isEnabled) ?? this.getDefaultCity();
  },
  switchCity(cityId: string): { city: SupportedCity; message?: string } {
    const city = cities.find((item) => item.id === cityId);
    if (!city || !city.isEnabled) {
      return {
        city: this.getDefaultCity(),
        message: "当前城市暂未开放，已为你切换到北京示例数据。",
      };
    }
    return { city };
  },
};
