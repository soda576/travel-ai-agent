import { appDataService } from "./appDataService";
import { cloudSyncService } from "./cloudSyncService";
import { storageService } from "./storageService";
import { tripService } from "./tripService";
import type { Trip } from "../types/trip";

export type TripCompletionResult = {
  trip: Trip;
  createdFootprintCount: number;
  skippedWithoutPlaceCount: number;
  syncStatus: "local" | "supabase" | "error";
  syncError?: string;
};

const getTripPlaceIds = (tripId: string, placeIds: string[]) => {
  const itemPlaceIds = tripService.getItems(tripId).map((item) => item.placeId).filter((id): id is string => Boolean(id));
  return [...new Set([...placeIds, ...itemPlaceIds])];
};

export async function completeTripWithFootprints(tripId: string): Promise<TripCompletionResult> {
  const details = tripService.get(tripId);
  if (!details) throw new Error("行程不存在或已被删除。");
  const existingVisits = storageService.getVisits();
  const trip = tripService.completeTrip(tripId);
  if (!trip) throw new Error("行程不存在或已被删除。");

  const placeIds = getTripPlaceIds(tripId, trip.placeIds);
  const newPlaceIds = placeIds.filter((placeId) => !existingVisits.some((visit) => visit.placeId === placeId));
  const visitedAt = trip.completedAt?.slice(0, 10) || new Date().toISOString().slice(0, 10);

  for (const placeId of newPlaceIds) {
    storageService.addVisit({
      placeId,
      cityId: trip.cityId,
      visitedAt,
      sourceTripId: trip.id,
      note: `完成行程单自动生成：${trip.title}`,
      photoUrls: [],
      moodTags: ["行程打卡"],
    });
  }

  const userId = await cloudSyncService.getAuthUserId();
  if (!userId) {
    return {
      trip,
      createdFootprintCount: newPlaceIds.length,
      skippedWithoutPlaceCount: details.items.filter((item) => !item.placeId).length,
      syncStatus: "local",
    };
  }

  try {
    for (const placeId of placeIds) {
      await appDataService.addVisit({
        placeId,
        cityId: trip.cityId,
        visitedAt,
        sourceTripId: trip.id,
        note: `完成行程单自动生成：${trip.title}`,
        photoUrls: [],
        moodTags: ["行程打卡"],
      });
    }
    await cloudSyncService.pushTripGraph(trip.id);
    return {
      trip,
      createdFootprintCount: newPlaceIds.length,
      skippedWithoutPlaceCount: details.items.filter((item) => !item.placeId).length,
      syncStatus: "supabase",
    };
  } catch (error) {
    return {
      trip,
      createdFootprintCount: newPlaceIds.length,
      skippedWithoutPlaceCount: details.items.filter((item) => !item.placeId).length,
      syncStatus: "error",
      syncError: error instanceof Error ? error.message : "云端足迹同步失败。",
    };
  }
}
