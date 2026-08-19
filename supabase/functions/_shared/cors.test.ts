import { describe, expect, it } from "vitest";
import { corsHeaders } from "./cors";

describe("Edge Function CORS headers", () => {
  it("allows the browser methods used by the travel workflow", () => {
    expect(corsHeaders["Access-Control-Allow-Methods"]).toBe("GET, POST, OPTIONS");
    expect(corsHeaders["Access-Control-Allow-Headers"]).toContain("authorization");
    expect(corsHeaders["Access-Control-Allow-Headers"]).toContain("apikey");
  });
});
