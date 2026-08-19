import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

const root = process.cwd();
const appSource = readFileSync(resolve(root, "src/App.tsx"), "utf8");

const appShellSource = readFileSync(resolve(root, "src/components/layout/AppShell.tsx"), "utf8");

it("keeps current console routes and redirects removed standalone features", () => {
  const requiredConsoleRoutes = [
    'path="/app"',
    'path="/app/explore"',
    'path="/app/trips"',
    'path="/app/settings"',
  ];

  const legacyRoutes = [
    'path="/planner"',
    'path="/footprint"',
  ];

  for (const pattern of requiredConsoleRoutes) {
    expect(appSource, `Missing required console route pattern: ${pattern}`).toContain(pattern);
  }

  for (const pattern of legacyRoutes) {
    expect(appSource, `Missing required legacy route pattern: ${pattern}`).toContain(pattern);
  }

  expect(appSource).toContain('<Route path="/random" element={<Navigate to="/app/explore" replace />} />');
  expect(appSource).toContain('<Route path="/wishlist" element={<Navigate to="/app" replace />} />');
  expect(appSource).not.toContain("./pages/RandomPage");
  expect(appSource).not.toContain("./pages/WishlistPage");
  expect(appShellSource).not.toContain("dashboard-dock");
});
