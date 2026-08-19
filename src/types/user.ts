export type Companion = "alone" | "couple" | "friends" | "family" | "parentChild" | "other";

export type UserVisitRecord = {
  id: string;
  placeId: string;
  cityId: string;
  sourceTripId?: string;
  visitedAt: string;
  companion?: Companion;
  note?: string;
  photoUrls?: string[];
  rating?: number;
  moodTags?: string[];
  cost?: number;
  wouldGoAgain?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type WishlistItem = {
  id: string;
  placeId: string;
  cityId: string;
  addedAt: string;
  tags?: string[];
  note?: string;
};

export type UserPreferences = {
  currentCityId: string;
  commonOrigins: string[];
  favoriteTags: string[];
};
