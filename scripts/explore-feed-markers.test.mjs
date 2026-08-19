import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

const root = process.cwd();

it("implements explore inspiration feed and integrates footprint timeline", () => {
  const explorePagePath = resolve(root, "src/pages/ExplorePage.tsx");
  const feedPath = resolve(root, "src/components/explore/InspirationFeed.tsx");
  const cardPath = resolve(root, "src/components/explore/InspirationCard.tsx");
  const workbenchPath = resolve(root, "src/components/explore/ExploreMapWorkbench.tsx");

  expect(existsSync(explorePagePath), "ExplorePage.tsx must exist").toBe(true);
  expect(existsSync(feedPath), "InspirationFeed.tsx must exist").toBe(true);
  expect(existsSync(cardPath), "InspirationCard.tsx must exist").toBe(true);
  expect(existsSync(workbenchPath), "ExploreMapWorkbench.tsx must exist").toBe(true);

  const pageSource = readFileSync(explorePagePath, "utf8");
  const feedSource = readFileSync(feedPath, "utf8");
  const cardSource = readFileSync(cardPath, "utf8");
  const workbenchSource = readFileSync(workbenchPath, "utf8");

  expect(pageSource, "Explore page must title inspiration and footprint").toContain("灵感与足迹");
  expect(feedSource, "Inspiration feed must feature search input").toContain("Search");
  expect(cardSource, "Inspiration card must offer direct plan trigger").toContain("以此开启规划");
  expect(workbenchSource, "Workbench must show curation status and OpenStreetMap attribution").toContain("OpenStreetMap");
});
