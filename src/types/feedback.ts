export type FeedbackType = "place-info" | "route" | "weather" | "image-rights" | "plan-quality" | "service-config";
export type FeedbackTargetType = "place" | "plan_session" | "route" | "settings" | "general";
export type FeedbackStatus = "pending" | "synced" | "error";

export type FeedbackItem = {
  id: string;
  type: FeedbackType;
  targetType: FeedbackTargetType;
  targetId?: string;
  message: string;
  contact?: string;
  createdAt: string;
  status: FeedbackStatus;
  syncSource: "local" | "supabase";
};
