import type { PlanSession } from "../types/planSession";
import type { Trip, TripItem, TripStatus } from "../types/trip";
import { isSupabaseConfigured, supabase } from "./supabaseClient";
import { storageService } from "./storageService";

const TRIPS_KEY = "qunawan.trips";
const TRIP_ITEMS_KEY = "qunawan.trip_items";

let memoryStore: Record<string, string> = {};

const getStorage = () => {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  return {
    getItem: (key: string) => memoryStore[key] ?? null,
    setItem: (key: string, val: string) => {
      memoryStore[key] = val;
    },
    removeItem: (key: string) => {
      delete memoryStore[key];
    },
  };
};

const readStorage = <T>(key: string, fallback: T): T => {
  try {
    const raw = getStorage().getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

const writeStorage = <T>(key: string, value: T): void => {
  try {
    getStorage().setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors
  }
};

export const tripService = {
  list(statusFilter?: TripStatus): Trip[] {
    const trips = readStorage<Trip[]>(TRIPS_KEY, []);
    const filtered = statusFilter ? trips.filter((t) => t.status === statusFilter) : trips;
    return filtered.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  },

  get(tripId: string): { trip: Trip; items: TripItem[] } | undefined {
    const trips = readStorage<Trip[]>(TRIPS_KEY, []);
    const trip = trips.find((t) => t.id === tripId);
    if (!trip) return undefined;

    const allItems = readStorage<TripItem[]>(TRIP_ITEMS_KEY, []);
    const items = allItems
      .filter((i) => i.tripId === tripId)
      .sort((a, b) => (a.dayIndex === b.dayIndex ? a.position - b.position : a.dayIndex - b.dayIndex));

    return { trip, items };
  },

  getItems(tripId: string): TripItem[] {
    return this.get(tripId)?.items || [];
  },

  calculateProgress(items: TripItem[]): number {
    if (items.length === 0) return 0;
    const completedCount = items.filter((i) => i.status === "completed").length;
    return Math.round((completedCount / items.length) * 100);
  },

  createFromPlan(planSession: PlanSession, conversationId?: string): { trip: Trip; items: TripItem[] } {
    const trips = readStorage<Trip[]>(TRIPS_KEY, []);
    const existingTrip = trips.find((t) => t.planSessionId === planSession.id);
    if (existingTrip) {
      const details = this.get(existingTrip.id);
      if (details) return details;
    }

    const now = new Date().toISOString();
    const tripId = `trip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const items: TripItem[] = [];
    const placeIdsSet = new Set<string>();

    let positionCounter = 0;

    if (planSession.timeline && Array.isArray(planSession.timeline)) {
      planSession.timeline.forEach((item, idx) => {
        const placeId = planSession.selectedPlaceIds?.[idx] || undefined;
        if (placeId) placeIdsSet.add(placeId);
        items.push({
          id: `item-${Date.now()}-${positionCounter++}`,
          tripId,
          dayIndex: 0,
          position: positionCounter,
          time: item.time,
          title: item.title || "行程节点",
          description: item.description || "",
          placeId,
          status: "pending",
        });
      });
    } else if ((planSession as any).routeSchedule && Array.isArray((planSession as any).routeSchedule)) {
      (planSession as any).routeSchedule.forEach((day: any, dayIndex: number) => {
        (day.items || []).forEach((item: any) => {
          if (item.placeId) placeIdsSet.add(item.placeId);
          items.push({
            id: `item-${Date.now()}-${positionCounter++}`,
            tripId,
            dayIndex: day.dayIndex ?? dayIndex,
            position: positionCounter,
            time: item.time,
            title: item.title || item.placeName || "行程节点",
            description: item.description || "",
            placeId: item.placeId,
            status: "pending",
          });
        });
      });
    }

    const title = planSession.destination || (planSession as any).destinationQuery || "周末游线行程";

    const trip: Trip = {
      id: tripId,
      conversationId,
      planSessionId: planSession.id,
      title,
      cityId: planSession.cityId || "beijing",
      status: "upcoming",
      startDate: planSession.date || undefined,
      endDate: planSession.endDate || planSession.date || undefined,
      placeIds: planSession.selectedPlaceIds?.length ? planSession.selectedPlaceIds : Array.from(placeIdsSet),
      progress: 0,
      createdAt: now,
      updatedAt: now,
      persistence: "local",
    };

    trips.unshift(trip);
    writeStorage(TRIPS_KEY, trips);

    const allItems = readStorage<TripItem[]>(TRIP_ITEMS_KEY, []);
    allItems.push(...items);
    writeStorage(TRIP_ITEMS_KEY, allItems);

    void import("./cloudSyncService").then(({ cloudSyncService }) => {
      void cloudSyncService.pushTripGraph(tripId);
    });

    return { trip, items };
  },

  toggleItem(tripId: string, itemId: string): { trip: Trip; items: TripItem[] } {
    const allItems = readStorage<TripItem[]>(TRIP_ITEMS_KEY, []);
    const targetItem = allItems.find((i) => i.tripId === tripId && i.id === itemId);
    if (!targetItem) {
      const current = this.get(tripId);
      if (!current) throw new Error(`Trip ${tripId} not found.`);
      return current;
    }

    const now = new Date().toISOString();
    targetItem.status = targetItem.status === "completed" ? "pending" : "completed";
    targetItem.completedAt = targetItem.status === "completed" ? now : undefined;
    writeStorage(TRIP_ITEMS_KEY, allItems);

    const tripItems = allItems.filter((i) => i.tripId === tripId);
    const completedCount = tripItems.filter((i) => i.status === "completed").length;
    const progress = tripItems.length > 0 ? Math.round((completedCount / tripItems.length) * 100) : 0;

    const trips = readStorage<Trip[]>(TRIPS_KEY, []);
    const trip = trips.find((t) => t.id === tripId);
    if (trip) {
      trip.progress = progress;
      if (trip.status === "draft" || trip.status === "upcoming") {
        if (progress > 0) trip.status = "active";
      }
      trip.updatedAt = now;
      writeStorage(TRIPS_KEY, trips);
    }

    return {
      trip: trip!,
      items: tripItems.sort((a, b) => (a.dayIndex === b.dayIndex ? a.position - b.position : a.dayIndex - b.dayIndex)),
    };
  },

  completeTrip(tripId: string): Trip | undefined {
    const trips = readStorage<Trip[]>(TRIPS_KEY, []);
    const trip = trips.find((t) => t.id === tripId);
    if (!trip) return undefined;

    const now = new Date().toISOString();
    trip.status = "completed";
    trip.progress = 100;
    trip.completedAt = now;
    trip.updatedAt = now;

    // Also mark all items as completed
    const allItems = readStorage<TripItem[]>(TRIP_ITEMS_KEY, []);
    allItems.forEach((i) => {
      if (i.tripId === tripId) {
        i.status = "completed";
        if (!i.completedAt) i.completedAt = now;
      }
    });
    writeStorage(TRIP_ITEMS_KEY, allItems);
    writeStorage(TRIPS_KEY, trips);

    // Create idempotent footprint records for trip places
    if (trip.placeIds && trip.placeIds.length > 0) {
      const existingVisits = storageService.getVisits();
      for (const placeId of trip.placeIds) {
        const alreadyExists = existingVisits.some((v) => v.placeId === placeId);
        if (!alreadyExists) {
          storageService.addVisit({
            placeId,
            cityId: trip.cityId,
            sourceTripId: trip.id,
            visitedAt: now.slice(0, 10),
            note: `完成行程单自动生成: ${trip.title}`,
            photoUrls: [],
            moodTags: ["行程打卡"],
          });
        }
      }
    }

    return trip;
  },

  async syncToCloud(trip: Trip): Promise<Trip> {
    if (!isSupabaseConfigured || !supabase) {
      return { ...trip, persistence: "local" };
    }
    try {
      const { data, error } = await supabase.from("trips").upsert({
        id: trip.id,
        conversation_id: trip.conversationId,
        plan_session_id: trip.planSessionId,
        title: trip.title,
        city_id: trip.cityId,
        status: trip.status,
        place_ids: trip.placeIds,
        progress: trip.progress,
        updated_at: trip.updatedAt,
        completed_at: trip.completedAt,
      }).select().single();

      if (error || !data) return { ...trip, persistence: "local" };
      return { ...trip, persistence: "supabase" };
    } catch {
      return { ...trip, persistence: "local" };
    }
  },

  // Testing helper
  _resetMemoryStore(): void {
    memoryStore = {};
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.removeItem(TRIPS_KEY);
      window.localStorage.removeItem(TRIP_ITEMS_KEY);
    }
  },
};
