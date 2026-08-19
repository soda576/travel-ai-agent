import type { Place } from "../types/place";
import type { UserVisitRecord, WishlistItem } from "../types/user";
import { storageService } from "./storageService";
import { isSupabaseConfigured, supabase } from "./supabaseClient";

const visitBucket = "visit-photos";

const requireUser = async () => {
  if (!supabase) return undefined;
  const { data } = await supabase.auth.getUser();
  return data.user;
};

const toWishlistItem = (row: {
  id: string;
  place_id: string;
  city_id: string;
  added_at: string;
  tags?: string[] | null;
  note?: string | null;
}): WishlistItem => ({
  id: row.id,
  placeId: row.place_id,
  cityId: row.city_id,
  addedAt: row.added_at,
  tags: row.tags ?? undefined,
  note: row.note ?? undefined,
});

const toVisitRecord = (row: {
  id: string;
  place_id: string;
  city_id: string;
  source_trip_id?: string | null;
  visited_at: string;
  companion?: UserVisitRecord["companion"] | null;
  note?: string | null;
  photo_urls?: string[] | null;
  rating?: number | null;
  mood_tags?: string[] | null;
  cost?: number | null;
  would_go_again?: boolean | null;
  created_at: string;
  updated_at: string;
}): UserVisitRecord => ({
  id: row.id,
  placeId: row.place_id,
  cityId: row.city_id,
  sourceTripId: row.source_trip_id ?? undefined,
  visitedAt: row.visited_at,
  companion: row.companion ?? undefined,
  note: row.note ?? undefined,
  photoUrls: row.photo_urls ?? [],
  rating: row.rating ?? undefined,
  moodTags: row.mood_tags ?? [],
  cost: row.cost ?? undefined,
  wouldGoAgain: row.would_go_again ?? undefined,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const appDataService = {
  async getWishlist(): Promise<WishlistItem[]> {
    const localItems = storageService.getWishlist();
    if (!isSupabaseConfigured || !supabase) return localItems;
    const user = await requireUser();
    if (!user) return localItems;
    try {
      const { data, error } = await supabase
        .from("wishlist_items")
        .select("id, place_id, city_id, added_at, tags, note")
        .eq("user_id", user.id)
        .order("added_at", { ascending: false });
      if (error) throw error;
      const cloudItems = (data ?? []).map(toWishlistItem);
      const byPlace = new Map(localItems.map((item) => [item.placeId, item]));
      cloudItems.forEach((item) => byPlace.set(item.placeId, item));
      const merged = [...byPlace.values()].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
      const cloudPlaceIds = new Set(cloudItems.map((item) => item.placeId));
      const pendingLocalItems = localItems.filter((item) => !cloudPlaceIds.has(item.placeId));
      if (pendingLocalItems.length) {
        const { error: pendingError } = await supabase.from("wishlist_items").upsert(
          pendingLocalItems.map((item) => ({
            id: item.id,
            user_id: user.id,
            place_id: item.placeId,
            city_id: item.cityId,
            added_at: item.addedAt,
            tags: item.tags ?? [],
            note: item.note,
          })),
          { onConflict: "user_id,place_id" },
        );
        if (pendingError) throw pendingError;
      }
      storageService.saveWishlist(merged);
      return merged;
    } catch {
      return localItems;
    }
  },
  async toggleWishlist(place: Place): Promise<WishlistItem[]> {
    if (!isSupabaseConfigured || !supabase) return storageService.toggleWishlist(place.id, place.cityId);
    const user = await requireUser();
    if (!user) return storageService.toggleWishlist(place.id, place.cityId);
    const { data: existing, error: existingError } = await supabase
      .from("wishlist_items")
      .select("id")
      .eq("user_id", user.id)
      .eq("place_id", place.id)
      .maybeSingle();
    if (existingError) throw existingError;
    if (existing) {
      const { error } = await supabase.from("wishlist_items").delete().eq("id", existing.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("wishlist_items").insert({
        user_id: user.id,
        place_id: place.id,
        city_id: place.cityId,
      });
      if (error) throw error;
    }
    return this.getWishlist();
  },
  async getVisits(): Promise<UserVisitRecord[]> {
    const localVisits = storageService.getVisits();
    if (!isSupabaseConfigured || !supabase) return localVisits;
    const user = await requireUser();
    if (!user) return localVisits;
    try {
      const { data, error } = await supabase
        .from("visit_records")
        .select("id, place_id, city_id, source_trip_id, visited_at, companion, note, photo_urls, rating, mood_tags, cost, would_go_again, created_at, updated_at")
        .eq("user_id", user.id)
        .order("visited_at", { ascending: false });
      if (error) throw error;
      const cloudVisits = (data ?? []).map(toVisitRecord);
      const byPlace = new Map(localVisits.map((visit) => [visit.placeId, visit]));
      cloudVisits.forEach((visit) => byPlace.set(visit.placeId, visit));
      const merged = [...byPlace.values()].sort((a, b) => b.visitedAt.localeCompare(a.visitedAt));
      const cloudPlaceIds = new Set(cloudVisits.map((visit) => visit.placeId));
      const pendingLocalVisits = localVisits.filter((visit) => !cloudPlaceIds.has(visit.placeId));
      if (pendingLocalVisits.length) {
        const now = new Date().toISOString();
        const { error: pendingError } = await supabase.from("visit_records").upsert(
          pendingLocalVisits.map((visit) => ({
            id: visit.id,
            user_id: user.id,
            place_id: visit.placeId,
            city_id: visit.cityId,
            source_trip_id: visit.sourceTripId,
            visited_at: visit.visitedAt,
            companion: visit.companion,
            note: visit.note,
            photo_urls: visit.photoUrls ?? [],
            rating: visit.rating,
            mood_tags: visit.moodTags ?? [],
            cost: visit.cost,
            would_go_again: visit.wouldGoAgain,
            updated_at: now,
          })),
          { onConflict: "user_id,place_id" },
        );
        if (pendingError) throw pendingError;
      }
      storageService.saveVisits(merged);
      return merged;
    } catch {
      return localVisits;
    }
  },
  getFootprints(): UserVisitRecord[] {
    return storageService.getVisits();
  },
  async addVisit(record: Omit<UserVisitRecord, "id" | "createdAt" | "updatedAt">, photoFiles: File[] = []): Promise<UserVisitRecord[]> {
    const localVisits = storageService.addVisit(record);
    if (!isSupabaseConfigured || !supabase) return localVisits;
    const user = await requireUser();
    if (!user) return localVisits;
    const uploadedUrls: string[] = [];
    for (const file of photoFiles) {
      const ext = file.name.split(".").pop() || "jpg";
      const path = `${user.id}/${record.placeId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from(visitBucket).upload(path, file, { upsert: false });
      if (error) throw error;
      const { data } = supabase.storage.from(visitBucket).getPublicUrl(path);
      uploadedUrls.push(data.publicUrl);
    }
    const now = new Date().toISOString();
    const { error } = await supabase.from("visit_records").upsert(
      {
        user_id: user.id,
        place_id: record.placeId,
        city_id: record.cityId,
        source_trip_id: record.sourceTripId,
        visited_at: record.visitedAt,
        companion: record.companion,
        note: record.note,
        photo_urls: [...(record.photoUrls ?? []), ...uploadedUrls],
        rating: record.rating,
        mood_tags: record.moodTags ?? [],
        cost: record.cost,
        would_go_again: record.wouldGoAgain,
        updated_at: now,
      },
      { onConflict: "user_id,place_id" },
    );
    if (error) throw error;
    await supabase.from("wishlist_items").delete().eq("user_id", user.id).eq("place_id", record.placeId);
    return this.getVisits();
  },
};
