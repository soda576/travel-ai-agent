import { beforeEach, describe, expect, it } from "vitest";
import { uiPreferenceService } from "./uiPreferenceService";

describe("uiPreferenceService", () => {
  beforeEach(() => {
    uiPreferenceService._resetMemoryStore();
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.clear();
    }
  });

  it("defaults sidebar to expanded (false)", () => {
    expect(uiPreferenceService.getSidebarCollapsed()).toBe(false);
  });

  it("persists and reads collapsed state", () => {
    uiPreferenceService.setSidebarCollapsed(true);
    expect(uiPreferenceService.getSidebarCollapsed()).toBe(true);

    uiPreferenceService.setSidebarCollapsed(false);
    expect(uiPreferenceService.getSidebarCollapsed()).toBe(false);
  });

  it("recovers gracefully from invalid or corrupted localStorage data", () => {
    uiPreferenceService._setRawForTesting("{ invalid json ");
    expect(uiPreferenceService.getSidebarCollapsed()).toBe(false);
  });
});
