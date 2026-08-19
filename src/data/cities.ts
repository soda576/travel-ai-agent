import type { SupportedCity } from "../types/city";

export const DEFAULT_CITY_ID = "beijing";

export const cities: SupportedCity[] = [
  {
    id: "beijing",
    name: "北京",
    country: "中国",
    region: "华北",
    center: { lat: 39.9042, lng: 116.4074 },
    timezone: "Asia/Shanghai",
    currency: "CNY",
    language: "zh-CN",
    isEnabled: true,
  },
  ...["上海", "广州", "深圳", "成都", "杭州", "南京", "重庆", "西安", "东京", "首尔", "巴黎"].map(
    (name, index) => ({
      id: `coming-${index}`,
      name,
      country: index > 7 ? "全球城市" : "中国",
      region: index > 7 ? "海外" : "即将开放",
      center: { lat: 39.9042, lng: 116.4074 },
      timezone: index > 7 ? "UTC" : "Asia/Shanghai",
      currency: index > 7 ? undefined : "CNY",
      language: index > 7 ? "en" : "zh-CN",
      isEnabled: false,
    }),
  ),
];
