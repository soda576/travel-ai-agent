import { isSupabaseConfigured, supabase } from "./supabaseClient";
import { conversationService } from "./conversationService";
import { attachmentService } from "./attachmentService";
import { tripService } from "./tripService";
import type { ConversationMessage } from "../types/conversation";

export type SyncResultStatus = "local" | "supabase" | "error";

export type SyncResult = {
  status: SyncResultStatus;
  error?: string;
};

export type WorkspaceMergeResult = {
  status: SyncResultStatus;
  mergedConversationsCount: number;
  mergedMessagesCount: number;
  mergedTripsCount: number;
  error?: string;
};

export const cloudSyncService = {
  async getAuthUserId(): Promise<string | null> {
    if (!isSupabaseConfigured || !supabase) return null;
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) return null;
      return data.user.id;
    } catch {
      return null;
    }
  },

  async pushConversationGraph(conversationId: string): Promise<SyncResult> {
    const userId = await this.getAuthUserId();
    if (!userId || !supabase) return { status: "local" };

    try {
      const conv = conversationService.get(conversationId);
      if (!conv) return { status: "error", error: "Conversation not found" };

      // 1. Upsert Conversation parent
      const convRow = {
        id: conv.id,
        user_id: userId,
        title: conv.title,
        city_id: conv.cityId,
        status: conv.status,
        latest_plan_session_id: conv.latestPlanSessionId || null,
        planning_state: conv.planningState || {},
        current_step: conv.currentStep || "understanding",
        updated_at: conv.updatedAt,
      };

      const { error: convErr } = await supabase
        .from("conversations")
        .upsert(convRow)
        .select()
        .single();

      if (convErr) return { status: "error", error: convErr.message };

      // 2. Upsert Messages children
      const messages = conversationService.getMessages(conversationId);
      if (messages.length > 0) {
        const msgRows = messages.map((m) => ({
          id: m.id,
          user_id: userId,
          conversation_id: m.conversationId,
          role: m.role,
          kind: m.kind,
          content: m.content,
          attachment_ids: m.attachmentIds || [],
          source_audit: m.sourceAudit || [],
          created_at: m.createdAt,
          plan_session_id: m.planSessionId || null,
          plan_session_snapshot: m.planSessionSnapshot || null,
          structured_payload: m.structuredPayload || null,
        }));

        const { error: msgErr } = await supabase.from("conversation_messages").upsert(msgRows);
        if (msgErr) return { status: "error", error: msgErr.message };
      }

      const attachments = attachmentService.listForConversation(conversationId);
      if (attachments.length > 0) {
        const attachmentRows = attachments.map((attachment) => ({
          id: attachment.id,
          user_id: userId,
          conversation_id: attachment.conversationId,
          name: attachment.name,
          mime_type: attachment.mimeType,
          size: attachment.size,
          source_type: attachment.sourceType,
          source_url: attachment.sourceUrl || null,
          extracted_text: attachment.extractedText || null,
          summary: attachment.summary || null,
          status: attachment.status,
        }));
        const { error: attachmentErr } = await supabase.from("conversation_attachments").upsert(attachmentRows);
        if (attachmentErr) return { status: "error", error: attachmentErr.message };
      }

      conversationService.update(conversationId, { persistence: "supabase" });
      return { status: "supabase" };
    } catch (err: unknown) {
      return { status: "error", error: err instanceof Error ? err.message : String(err) };
    }
  },

  async pushTripGraph(tripId: string): Promise<SyncResult> {
    const userId = await this.getAuthUserId();
    if (!userId || !supabase) return { status: "local" };

    try {
      const tripData = tripService.get(tripId);
      if (!tripData) return { status: "error", error: "Trip not found" };
      const trip = tripData.trip;

      // 1. Upsert Trip parent
      const tripRow = {
        id: trip.id,
        user_id: userId,
        conversation_id: trip.conversationId || null,
        plan_session_id: trip.planSessionId,
        title: trip.title,
        city_id: trip.cityId,
        status: trip.status,
        start_date: trip.startDate || null,
        end_date: trip.endDate || null,
        place_ids: trip.placeIds || [],
        progress: trip.progress || 0,
        updated_at: trip.updatedAt,
      };

      const { error: tripErr } = await supabase
        .from("trips")
        .upsert(tripRow)
        .select()
        .single();

      if (tripErr) return { status: "error", error: tripErr.message };

      // 2. Upsert TripItems children
      const items = tripService.getItems(tripId);
      if (items.length > 0) {
        const itemRows = items.map((it) => ({
          id: it.id,
          user_id: userId,
          trip_id: tripId,
          day_index: it.dayIndex,
          position: it.position,
          time: it.time || null,
          title: it.title,
          description: it.description,
          place_id: it.placeId || null,
          status: it.status,
          completed_at: it.completedAt || null,
        }));

        const { error: itemErr } = await supabase.from("trip_items").upsert(itemRows);
        if (itemErr) return { status: "error", error: itemErr.message };
      }

      return { status: "supabase" };
    } catch (err: unknown) {
      return { status: "error", error: err instanceof Error ? err.message : String(err) };
    }
  },

  async pullAndMergeWorkspace(): Promise<WorkspaceMergeResult> {
    const userId = await this.getAuthUserId();
    if (!userId || !supabase) {
      return { status: "local", mergedConversationsCount: 0, mergedMessagesCount: 0, mergedTripsCount: 0 };
    }

    try {
      // Pull remote conversations
      const { data: remoteConvs } = await supabase.from("conversations").select("*").eq("user_id", userId);
      let mergedConvsCount = 0;

      if (remoteConvs && Array.isArray(remoteConvs)) {
        for (const rc of remoteConvs) {
          const local = conversationService.get(rc.id);
          if (!local || new Date(rc.updated_at).getTime() >= new Date(local.updatedAt).getTime()) {
            conversationService.upsertFromCloud({
              id: rc.id,
              title: rc.title,
              cityId: rc.city_id,
              status: rc.status,
              latestPlanSessionId: rc.latest_plan_session_id,
              planningState: rc.planning_state || undefined,
              currentStep: rc.current_step || undefined,
              updatedAt: rc.updated_at,
              createdAt: rc.created_at,
              persistence: "supabase",
            });
            mergedConvsCount++;
          }
        }
      }

      const { data: remoteMessages } = await supabase
        .from("conversation_messages")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: true });
      let mergedMessagesCount = 0;
      if (remoteMessages && Array.isArray(remoteMessages)) {
        const messages = remoteMessages.flatMap((row): ConversationMessage[] => {
          if (typeof row?.id !== "string" || typeof row?.conversation_id !== "string") return [];
          const kind = row.kind === "question" || row.kind === "confirmation" || row.kind === "guide" || row.kind === "status"
            ? row.kind
            : "text";
          return [{
            id: row.id,
            conversationId: row.conversation_id,
            role: row.role === "assistant" || row.role === "system" ? row.role : "user",
            kind,
            content: typeof row.content === "string" ? row.content : "",
            attachmentIds: Array.isArray(row.attachment_ids) ? row.attachment_ids.filter((id: unknown): id is string => typeof id === "string") : [],
            sourceAudit: Array.isArray(row.source_audit) ? row.source_audit : [],
            createdAt: typeof row.created_at === "string" ? row.created_at : new Date().toISOString(),
            ...(typeof row.plan_session_id === "string" ? { planSessionId: row.plan_session_id } : {}),
            ...(row.plan_session_snapshot ? { planSessionSnapshot: row.plan_session_snapshot } : {}),
            ...(row.structured_payload ? { structuredPayload: row.structured_payload } : {}),
          }];
        });
        mergedMessagesCount = conversationService.mergeMessages(messages);
      }

      // Pull remote trips
      const { data: remoteTrips } = await supabase.from("trips").select("*").eq("user_id", userId);
      let mergedTripsCount = 0;

      if (remoteTrips && Array.isArray(remoteTrips)) {
        for (const rt of remoteTrips) {
          const local = tripService.get(rt.id);
          if (!local || new Date(rt.updated_at).getTime() >= new Date(local.trip.updatedAt).getTime()) {
            mergedTripsCount++;
          }
        }
      }

      return {
        status: "supabase",
        mergedConversationsCount: mergedConvsCount,
        mergedMessagesCount,
        mergedTripsCount: mergedTripsCount,
      };
    } catch (err: unknown) {
      return {
        status: "error",
        mergedConversationsCount: 0,
        mergedMessagesCount: 0,
        mergedTripsCount: 0,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  },
};
