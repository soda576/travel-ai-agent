import { afterEach, describe, expect, it, vi } from "vitest";
import { serviceHealthService } from "./serviceHealthService";

describe("serviceHealthService", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("does not present a reachable Functions gateway as verified LLM availability", () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://project.example.test/functions/v1");
    vi.stubEnv("VITE_LLM_PROVIDER", "deepseek");

    const llm = serviceHealthService.getServiceStatuses({
      checkedAt: "2099-01-01T00:00:00.000Z",
      supabase: { configured: true, status: "reachable", authenticated: false, detail: "ok" },
      functions: { configured: true, status: "reachable", authenticated: false, detail: "gateway ok" },
    }).find((service) => service.id === "llm");

    expect(llm).toMatchObject({ configured: true, status: "degraded" });
    expect(llm?.detail).toContain("实际规划时验证");
  });
});
