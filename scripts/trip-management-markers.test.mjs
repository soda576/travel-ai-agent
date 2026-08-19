import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

const root = process.cwd();

it("implements trip management console and interactive execution detail view", () => {
  const pagePath = resolve(root, "src/pages/TripsConsolePage.tsx");
  const cardPath = resolve(root, "src/components/trip/TripCard.tsx");
  const detailPath = resolve(root, "src/components/trip/TripDetailView.tsx");

  expect(existsSync(pagePath), "TripsConsolePage.tsx must exist").toBe(true);
  expect(existsSync(cardPath), "TripCard.tsx must exist").toBe(true);
  expect(existsSync(detailPath), "TripDetailView.tsx must exist").toBe(true);

  const pageSource = readFileSync(pagePath, "utf8");
  const cardSource = readFileSync(cardPath, "utf8");
  const detailSource = readFileSync(detailPath, "utf8");

  expect(pageSource, "Trips page title must be present").toContain("我的行程单");
  expect(pageSource, "Trips page must support status filters").toContain("all");
  expect(cardSource, "Trip card must display completion progress rate").toContain("completionRate");
  expect(detailSource, "Trip detail view must support toggling item check").toContain("toggleItem");
  expect(detailSource, "Trip detail view must support export action").toContain("导出");
});
