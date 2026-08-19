import { describe, expect, it } from "vitest";
import { resolveFunctionsBaseUrl } from "./supabaseClient";

describe("resolveFunctionsBaseUrl", () => {
  it("uses the public API base first and Supabase URL as the function gateway fallback", () => {
    expect(resolveFunctionsBaseUrl("https://api.example.test/functions/v1/", "https://project.example.test", false))
      .toBe("https://api.example.test/functions/v1");
    expect(resolveFunctionsBaseUrl(undefined, "https://project.example.test/", false))
      .toBe("https://project.example.test/functions/v1");
    expect(resolveFunctionsBaseUrl(undefined, undefined, true)).toBe("/functions/v1");
  });
});
