import { beforeEach, describe, expect, it, vi } from "vitest";
import { cloudSyncService } from "./cloudSyncService";
import { conversationService } from "./conversationService";
import { tripService } from "./tripService";
import { supabase } from "./supabaseClient";

vi.mock("./supabaseClient", () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      getUser: vi.fn(),
    },
    from: vi.fn(),
  },
}));

describe("cloudSyncService RLS and graph mapper contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    conversationService._resetMemoryStore();
    tripService._resetMemoryStore();
  });

  it("returns status: local and does not call .from() when user is unauthenticated", async () => {
    (supabase!.auth.getUser as any).mockResolvedValue({ data: { user: null }, error: null });

    const conv = conversationService.create("beijing", "未登录对话");
    const result = await cloudSyncService.pushConversationGraph(conv.id);

    expect(result.status).toBe("local");
    expect(supabase!.from).not.toHaveBeenCalled();
  });

  it("maps user_id and foreign keys explicitly on authenticated pushConversationGraph", async () => {
    (supabase!.auth.getUser as any).mockResolvedValue({
      data: { user: { id: "user-123" } },
      error: null,
    });

    const mockUpsert = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({ data: {}, error: null }),
      }),
      error: null,
    });

    (supabase!.from as any).mockImplementation((_table: string) => {
      return {
        upsert: mockUpsert,
        select: vi.fn().mockImplementation(() => ({
          single: vi.fn().mockResolvedValue({ data: {}, error: null }),
        })),
      };
    });

    const conv = conversationService.create("beijing", "云端对话");
    conversationService.addMessage({
      conversationId: conv.id,
      role: "user",
      kind: "text",
      content: "测试消息",
      attachmentIds: [],
      sourceAudit: [],
    });

    const result = await cloudSyncService.pushConversationGraph(conv.id);
    expect(result.status).toBe("supabase");

    expect(supabase!.from).toHaveBeenCalledWith("conversations");
    expect(supabase!.from).toHaveBeenCalledWith("conversation_messages");

    const convUpsertCall = mockUpsert.mock.calls.find(
      (call) => call[0] && call[0].user_id === "user-123" && call[0].city_id === "beijing"
    );
    expect(convUpsertCall).toBeTruthy();

    const msgUpsertCall = mockUpsert.mock.calls.find(
      (call) =>
        Array.isArray(call[0]) &&
        call[0].length > 0 &&
        call[0][0].user_id === "user-123" &&
        call[0][0].conversation_id === conv.id
    );
    expect(msgUpsertCall).toBeTruthy();
  });

  it("maps user_id and trip_id explicitly on pushTripGraph", async () => {
    (supabase!.auth.getUser as any).mockResolvedValue({
      data: { user: { id: "user-123" } },
      error: null,
    });

    const mockUpsert = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({ data: {}, error: null }),
      }),
      error: null,
    });

    (supabase!.from as any).mockImplementation(() => ({
      upsert: mockUpsert,
      select: vi.fn().mockImplementation(() => ({
        single: vi.fn().mockResolvedValue({ data: {}, error: null }),
      })),
    }));

    const mockPlan: any = {
      id: "ps-test",
      cityId: "beijing",
      destination: "故宫",
      origin: "家",
      date: "2026-08-15",
      companion: "朋友",
      budgetLevel: "medium",
      mode: "search",
      theme: "游览",
      candidatePlaceNames: ["故宫"],
      selectedPlaceIds: ["p1"],
      summary: "故宫规划",
      weatherAdvice: "晴",
      budgetText: "100元",
      timeline: [{ time: "09:00", title: "游览故宫", description: "看太和殿" }],
      transportOptions: [],
      sourceAudit: [],
      generatedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      persistence: "local",
    };

    const { trip } = tripService.createFromPlan(mockPlan);
    const result = await cloudSyncService.pushTripGraph(trip.id);

    expect(result.status).toBe("supabase");
    expect(supabase!.from).toHaveBeenCalledWith("trips");
    expect(supabase!.from).toHaveBeenCalledWith("trip_items");

    const tripUpsertCall = mockUpsert.mock.calls.find(
      (call) => call[0] && call[0].user_id === "user-123" && call[0].id === trip.id
    );
    expect(tripUpsertCall).toBeTruthy();
  });
});
