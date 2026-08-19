import type { GeoPoint, RouteOption } from "../types/route";
import type { PlanSession } from "../types/planSession";

export type GuideMapDataState = "live" | "estimated" | "unavailable";

export type GuideMapModel = {
  cityId?: string;
  destinationLabel: string;
  originPoint?: GeoPoint;
  destinationPoint?: GeoPoint;
  transportOptions: RouteOption[];
  dataState: GuideMapDataState;
};

export function buildGuideMapModel(session?: PlanSession): GuideMapModel {
  if (!session) {
    return {
      destinationLabel: "未知目的地",
      transportOptions: [],
      dataState: "unavailable",
    };
  }

  const originPoint = session.originPoint;
  const destinationPoint = session.destinationPoint;
  const transportOptions = session.transportOptions || [];

  let dataState: GuideMapDataState = "unavailable";

  const hasBothCoords = Boolean(
    originPoint &&
      destinationPoint &&
      Number.isFinite(originPoint.lat) &&
      Number.isFinite(originPoint.lng) &&
      Number.isFinite(destinationPoint.lat) &&
      Number.isFinite(destinationPoint.lng),
  );
  if (hasBothCoords) {
    const hasLiveAmapRoute = transportOptions.some((opt) => opt.source === "amap");
    if (hasLiveAmapRoute && originPoint?.source === "amap" && destinationPoint?.source === "amap") {
      dataState = "live";
    } else {
      dataState = "estimated";
    }
  }

  return {
    cityId: session.cityId,
    destinationLabel: session.destination || "未知目的地",
    originPoint,
    destinationPoint,
    transportOptions,
    dataState,
  };
}
