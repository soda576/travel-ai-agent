import { storageService } from "./storageService";
import { isSupabaseConfigured, supabase } from "./supabaseClient";
import type { PlanSession } from "../types/planSession";

const tableName = "plan_sessions";
// Guaranteed fallback store: localStorage.

const currentUserId = async () => {
  if (!isSupabaseConfigured || !supabase) return undefined;
  const { data } = await supabase.auth.getUser();
  return data.user?.id;
};

const toRow = (session: PlanSession, userId: string) => ({
  id: session.id,
  user_id: userId,
  city_id: session.cityId,
  destination: session.destination,
  origin: session.origin,
  travel_date: session.date,
  travel_end_date: session.endDate || session.date,
  companion: session.companion,
  budget_level: session.budgetLevel,
  mode: session.mode,
  theme: session.theme,
  candidate_place_names: session.candidatePlaceNames,
  selected_place_ids: session.selectedPlaceIds,
  summary: session.summary,
  weather_advice: session.weatherAdvice,
  budget_text: session.budgetText,
  timeline: session.timeline,
  transport_options: session.transportOptions,
  source_audit: session.sourceAudit,
  generated_at: session.generatedAt,
  updated_at: session.updatedAt,
});

const fromRow = (row: Record<string, unknown>): PlanSession => ({
  id: String(row.id),
  cityId: String(row.city_id ?? "beijing"),
  destination: String(row.destination ?? ""),
  origin: String(row.origin ?? ""),
  date: String(row.travel_date ?? ""),
  endDate: String(row.travel_end_date ?? row.travel_date ?? ""),
  companion: String(row.companion ?? "未指定同行人"),
  budgetLevel: String(row.budget_level ?? "any"),
  mode: (row.mode as PlanSession["mode"]) ?? "manual",
  theme: String(row.theme ?? "realistic"),
  candidatePlaceNames: Array.isArray(row.candidate_place_names) ? row.candidate_place_names.map(String) : [],
  selectedPlaceIds: Array.isArray(row.selected_place_ids) ? row.selected_place_ids.map(String) : [],
  summary: String(row.summary ?? ""),
  weatherAdvice: String(row.weather_advice ?? ""),
  budgetText: String(row.budget_text ?? ""),
  timeline: Array.isArray(row.timeline) ? row.timeline as PlanSession["timeline"] : [],
  transportOptions: Array.isArray(row.transport_options) ? row.transport_options as PlanSession["transportOptions"] : [],
  sourceAudit: Array.isArray(row.source_audit) ? row.source_audit as PlanSession["sourceAudit"] : [],
  generatedAt: String(row.generated_at ?? new Date().toISOString()),
  updatedAt: String(row.updated_at ?? new Date().toISOString()),
  persistence: "supabase",
});

export const planSessionService = {
  async getLatestPlanSession(): Promise<PlanSession | undefined> {
    const localSession = storageService.getPlanSession();
    const userId = await currentUserId();
    if (!userId || !supabase) return localSession;

    try {
      const { data, error } = await supabase
        .from(tableName)
        .select("*")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error || !data) return localSession;
      return fromRow(data);
    } catch {
      return localSession;
    }
  },
  async savePlanSession(session: PlanSession): Promise<PlanSession> {
    const localSession: PlanSession = { ...session, persistence: "local", updatedAt: new Date().toISOString() };
    storageService.savePlanSession(localSession);

    const userId = await currentUserId();
    if (!userId || !supabase) return localSession;

    try {
      const cloudSession = { ...localSession, persistence: "supabase" as const };
      const { error } = await supabase.from(tableName).upsert(toRow(cloudSession, userId), { onConflict: "id" });
      if (error) return localSession;
      storageService.savePlanSession(cloudSession);
      return cloudSession;
    } catch {
      return localSession;
    }
  },
  async clearPlanSession(): Promise<void> {
    const localSession = storageService.getPlanSession();
    storageService.clearPlanSession();
    const userId = await currentUserId();
    if (!userId || !supabase || !localSession) return;

    try {
      await supabase.from(tableName).delete().eq("user_id", userId).eq("id", localSession.id);
    } catch {
      // Local clearing is the guaranteed fallback.
    }
  },
};
