export type TripStatus = "draft" | "upcoming" | "active" | "completed";
export type TripItemStatus = "pending" | "completed";

export type Trip = {
  id: string;
  conversationId?: string;
  planSessionId: string;
  title: string;
  cityId: string;
  status: TripStatus;
  startDate?: string;
  endDate?: string;
  placeIds: string[];
  progress: number;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  persistence: "local" | "supabase";
};

export type TripItem = {
  id: string;
  tripId: string;
  dayIndex: number;
  position: number;
  time?: string;
  title: string;
  description: string;
  placeId?: string;
  status: TripItemStatus;
  completedAt?: string;
};
