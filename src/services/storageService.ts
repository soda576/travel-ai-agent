import { DEFAULT_CITY_ID } from "../data/cities";
import type { FeedbackItem } from "../types/feedback";
import type { PlanSession } from "../types/planSession";
import type { UserPreferences, UserVisitRecord, WishlistItem } from "../types/user";

const keys = {
  preferences: "qunawan.preferences",
  wishlist: "qunawan.wishlist",
  visits: "qunawan.visits",
  planSession: "qunawan.plan_session",
  feedbackItems: "qunawan.feedback_items",
  conversations: "qunawan.conversations",
  conversationMessages: "qunawan.conversation_messages",
  conversationAttachments: "qunawan.conversation_attachments",
  trips: "qunawan.trips",
  tripItems: "qunawan.trip_items",
  migrationV1: "qunawan.agent_console_migration_v1",
};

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

const safeParse = <T>(value: string | null, fallback: T): T => {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
};

const read = <T>(key: string, fallback: T): T => {
  return safeParse(getStorage().getItem(key), fallback);
};

const write = <T>(key: string, value: T) => {
  getStorage().setItem(key, JSON.stringify(value));
};

export const storageService = {
  getPreferences(): UserPreferences {
    return read<UserPreferences>(keys.preferences, {
      currentCityId: DEFAULT_CITY_ID,
      commonOrigins: ["家", "公司", "学校", "地铁站"],
      favoriteTags: ["拍照", "咖啡", "Citywalk"],
    });
  },
  savePreferences(preferences: UserPreferences) {
    write(keys.preferences, preferences);
  },
  getWishlist(): WishlistItem[] {
    return read<WishlistItem[]>(keys.wishlist, []);
  },
  saveWishlist(items: WishlistItem[]) {
    write(keys.wishlist, items);
  },
  toggleWishlist(placeId: string, cityId: string): WishlistItem[] {
    const items = this.getWishlist();
    const existing = items.find((item) => item.placeId === placeId);
    const next = existing
      ? items.filter((item) => item.placeId !== placeId)
      : [
          ...items,
          {
            id: crypto.randomUUID(),
            placeId,
            cityId,
            addedAt: new Date().toISOString(),
          },
        ];
    this.saveWishlist(next);
    return next;
  },
  getVisits(): UserVisitRecord[] {
    return read<UserVisitRecord[]>(keys.visits, []);
  },
  saveVisits(items: UserVisitRecord[]) {
    write(keys.visits, items);
  },
  addVisit(record: Omit<UserVisitRecord, "id" | "createdAt" | "updatedAt">): UserVisitRecord[] {
    const now = new Date().toISOString();
    const visits = this.getVisits();
    const next = [
      {
        id: crypto.randomUUID(),
        createdAt: now,
        updatedAt: now,
        ...record,
      },
      ...visits.filter((visit) => visit.placeId !== record.placeId),
    ];
    this.saveVisits(next);
    this.saveWishlist(this.getWishlist().filter((item) => item.placeId !== record.placeId));
    return next;
  },
  getPlanSession(): PlanSession | undefined {
    return read<PlanSession | undefined>(keys.planSession, undefined);
  },
  savePlanSession(session: PlanSession) {
    write(keys.planSession, session);
  },
  clearPlanSession() {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(keys.planSession);
  },
  getFeedbackItems(): FeedbackItem[] {
    return read<FeedbackItem[]>(keys.feedbackItems, []);
  },
  saveFeedbackItems(items: FeedbackItem[]) {
    write(keys.feedbackItems, items);
  },
  exportUserData(): string {
    const dump: Record<string, unknown> = {};
    Object.entries(keys).forEach(([prop, key]) => {
      dump[prop] = read(key, null);
    });
    return JSON.stringify(dump, null, 2);
  },
  clearAllUserData(): void {
    if (typeof window === "undefined") return;
    Object.values(keys).forEach((key) => {
      window.localStorage.removeItem(key);
    });
  },
};
