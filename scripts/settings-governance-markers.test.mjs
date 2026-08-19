import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

const root = process.cwd();

it("implements settings governance console with service health board and compliance links", () => {
  const pagePath = resolve(root, "src/pages/SettingsPage.tsx");
  const boardPath = resolve(root, "src/components/settings/ServiceHealthBoard.tsx");
  const portalPath = resolve(root, "src/components/settings/CompliancePortal.tsx");

  expect(existsSync(pagePath), "SettingsPage.tsx must exist").toBe(true);
  expect(existsSync(boardPath), "ServiceHealthBoard.tsx must exist").toBe(true);
  expect(existsSync(portalPath), "CompliancePortal.tsx must exist").toBe(true);

  const pageSource = readFileSync(pagePath, "utf8");
  const boardSource = readFileSync(boardPath, "utf8");
  const healthServiceSource = readFileSync(resolve(root, "src/services/serviceHealthService.ts"), "utf8");
  const portalSource = readFileSync(portalPath, "utf8");

  expect(pageSource, "Settings page must title service governance").toContain("服务接入与合规治理");
  expect(boardSource, "Service health board must use a real health probe").toContain("probeServiceHealth");
  expect(boardSource, "Service health board must expose a restrained live status").toContain("aria-live");
  expect(healthServiceSource, "Service health board must render core services").toContain("Supabase");
  expect(healthServiceSource, "Service health board must render Amap status").toContain("高德 Web 服务代理");
  expect(portalSource, "Compliance portal must link to privacy").toContain("/privacy");
  expect(portalSource, "Compliance portal must link to terms").toContain("/terms");
  expect(portalSource, "Compliance portal must link to sources").toContain("/sources");

  // Ensure no raw secret key labels are exposed
  const combined = pageSource + boardSource + portalSource;
  expect(combined, "Settings must not leak raw private key names").not.toContain("DEEPSEEK_API_KEY");
  expect(combined, "Settings must not leak raw private key names").not.toContain("AMAP_WEB_SERVICE_KEY");

  // Ensure service health does not claim 'all ready' when unconfigured
  expect(healthServiceSource, "Service health must distinguish configured from reachable").toContain("reachable");
  expect(healthServiceSource, "Service health must distinguish configured from reachable").toContain("not_configured");
});
