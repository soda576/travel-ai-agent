import { storageService } from "./storageService";
import { isSupabaseConfigured, supabase } from "./supabaseClient";
import type { FeedbackItem, FeedbackTargetType, FeedbackType } from "../types/feedback";

const tableName = "feedback_items";
// Guaranteed fallback store: localStorage.

const currentUserId = async () => {
  if (!isSupabaseConfigured || !supabase) return undefined;
  const { data } = await supabase.auth.getUser();
  return data.user?.id;
};

const toRow = (item: FeedbackItem, userId?: string) => ({
  id: item.id,
  user_id: userId,
  feedback_type: item.type,
  target_type: item.targetType,
  target_id: item.targetId,
  message: item.message,
  contact: item.contact,
  status: item.status,
  sync_source: item.syncSource,
  created_at: item.createdAt,
});

export const feedbackService = {
  getFeedbackItems(): FeedbackItem[] {
    return storageService.getFeedbackItems();
  },
  async submitFeedback(input: {
    type: FeedbackType;
    targetType: FeedbackTargetType;
    targetId?: string;
    message: string;
    contact?: string;
  }): Promise<FeedbackItem[]> {
    const createdAt = new Date().toISOString();
    const baseItem: FeedbackItem = {
      id: crypto.randomUUID(),
      type: input.type,
      targetType: input.targetType,
      targetId: input.targetId,
      message: input.message.trim(),
      contact: input.contact?.trim() || undefined,
      createdAt,
      status: "pending",
      syncSource: "local",
    };

    const localItems = [baseItem, ...storageService.getFeedbackItems()];
    storageService.saveFeedbackItems(localItems);

    const userId = await currentUserId();
    if (!userId || !supabase) return localItems;

    try {
      const syncedItem: FeedbackItem = { ...baseItem, status: "synced", syncSource: "supabase" };
      const { error } = await supabase.from(tableName).insert(toRow(syncedItem, userId));
      if (error) return localItems;
      const next = [syncedItem, ...localItems.filter((item) => item.id !== baseItem.id)];
      storageService.saveFeedbackItems(next);
      return next;
    } catch {
      return localItems;
    }
  },
};
