import type { GuidePlan } from "../types/route";
import type { Place } from "../types/place";
import { mapService } from "./mapService";
import { placeService } from "./placeService";
import { weatherService } from "./weatherService";
import { aiService } from "./aiService";

export const recommendationService = {
  async buildGuide(
    place: Place,
    origin: string,
    date: string,
    userPreferences: { companion: string; budgetLevel: string; preferences: string[] },
  ): Promise<GuidePlan> {
    const weather = await weatherService.getDailyForecast(place.cityId, date);
    const destination = await mapService.geocode(place.address, place.cityId);
    const start = await mapService.geocode(origin, place.cityId);
    const transportOptions = start && destination
      ? [
          ...(await mapService.getTransitRoute(start, destination, place.cityId)),
          ...(await mapService.getDrivingRoute(start, destination, place.cityId)),
          ...(await mapService.getWalkingRoute(start, destination, place.cityId)),
        ]
      : [];
    const nearbyPlaces = placeService.nearbyPlaces(place);
    const secondStop = nearbyPlaces[0];
    const alternativePlace = weatherService.isWeatherRisk(weather) && place.indoorOutdoor === "outdoor"
      ? placeService.findIndoorAlternative(place)
      : undefined;
    const aiGuide = await aiService.generateGuide({
      place,
      nearbyPlaces,
      weather,
      routeOptions: transportOptions,
      origin,
      date,
      ...userPreferences,
    });

    return {
      place,
      generationSource: aiGuide ? "ai" : "rules",
      isRecommendedToday: !alternativePlace,
      rating: alternativePlace ? 3 : 5,
      weatherAdvice: aiGuide?.weatherAdvice || (alternativePlace
        ? `今天不太适合长时间户外，建议切换到 ${alternativePlace.name} 或缩短户外停留。`
        : weather.advice),
      timeline: aiGuide?.timeline ?? [
        { time: "13:00", title: "从出发地出发", description: "预留一点路上缓冲，不用赶。", icon: "MapPin" },
        { time: "13:45", title: `到达 ${place.name}`, description: "先熟悉主区域，挑一个最想看的点。", icon: "Sparkles" },
        { time: "15:00", title: "拍照/展览/主体验", description: place.recommendation, icon: "Camera" },
        { time: "16:20", title: "咖啡或休息", description: "找附近安静位置坐一会儿。", icon: "Coffee" },
        { time: "17:20", title: secondStop ? `顺路去 ${secondStop.name}` : "顺路第二站", description: "第二站不安排太满，保留周末松弛感。", icon: "Route" },
        { time: "19:00", title: "晚餐或返程", description: "根据体力选择吃饭或直接回家。", icon: "Utensils" },
      ],
      mapPoints: aiGuide?.mapPoints ?? [
        { label: "第一站", placeName: place.name, note: "主目的地" },
        { label: "休息点", placeName: "附近咖啡/茶饮", note: "中途补能" },
        { label: "拍照点", placeName: place.tags.includes("拍照") ? place.name : "街区转角", note: "避开人流高峰" },
        { label: "第二站", placeName: secondStop?.name ?? "附近餐厅", note: "轻松串联" },
      ],
      transportOptions,
      pitfalls: aiGuide?.pitfalls ?? [
        "周末 14:00-17:00 通常人最多，建议早一点或傍晚去。",
        place.reservationRequired ? "这个地点建议提前预约，不要临出门才查票。" : "不强制预约，但热门活动仍建议出发前确认。",
        "拍照点不要全部排队，选人少的侧面角度更舒服。",
        "如果天气突变，优先切到附近室内点，不要硬扛户外路线。",
      ],
      secondStop: secondStop as Place | undefined,
      alternativePlace,
      originPoint: start,
      destinationPoint: destination,
    };
  },
};
