import { describe, expect, it } from "vitest";
import { probeServiceHealth } from "./serviceHealthProbeService";

const configured = {
  supabaseUrl: "https://project.example.test",
  anonKey: "public-test-key",
  functionsBaseUrl: "https://project.example.test/functions/v1",
  authenticated: false,
};

describe("service health probe", () => {
  it("reports an unconfigured public runtime without issuing a request", async () => {
    let calls = 0;
    const snapshot = await probeServiceHealth(async () => {
      calls += 1;
      return new Response(null, { status: 200 });
    }, 50, { authenticated: false });

    expect(snapshot.supabase).toMatchObject({ configured: false, status: "not_configured", authenticated: false });
    expect(calls).toBe(0);
  });

  it("requires public auth and REST reachability, without leaking configuration values", async () => {
    const snapshot = await probeServiceHealth(async () => new Response(null, { status: 200 }), 50, configured);

    expect(snapshot.supabase).toMatchObject({ configured: true, status: "reachable", authenticated: false });
    expect(snapshot.functions.status).toBe("reachable");
    expect(JSON.stringify(snapshot)).not.toContain("project.example.test");
    expect(JSON.stringify(snapshot)).not.toContain("public-test-key");
  });

  it("reports a timeout as unreachable instead of treating configured variables as ready", async () => {
    const timeoutFetch: typeof fetch = (_input, init) => new Promise((_, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("timed out", "TimeoutError")), { once: true });
    }) as Promise<Response>;

    const snapshot = await probeServiceHealth(timeoutFetch, 5, configured);
    expect(snapshot.supabase.status).toBe("unreachable");
    expect(snapshot.functions.status).toBe("unreachable");
  });

  it("retries the Functions probe once to tolerate an Edge Function cold start", async () => {
    let functionCalls = 0;
    const fetchWithColdStart: typeof fetch = async (input) => {
      const url = String(input);
      if (!url.includes("/functions/v1/")) return new Response(null, { status: 200 });
      functionCalls += 1;
      if (functionCalls === 1) throw new DOMException("cold start timeout", "TimeoutError");
      return new Response(null, { status: 200 });
    };

    const snapshot = await probeServiceHealth(fetchWithColdStart, 50, configured);

    expect(functionCalls).toBe(2);
    expect(snapshot.functions.status).toBe("reachable");
  });
});
