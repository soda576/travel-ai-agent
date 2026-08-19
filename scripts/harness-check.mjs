import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const read = (path) => readFileSync(resolve(root, path), "utf8");
const readOptional = (path) => {
  try {
    return read(path);
  } catch {
    failures.push(`Missing required file: ${path}`);
    return "";
  }
};

const failures = [];
const requireIncludes = (label, source, patterns) => {
  for (const pattern of patterns) {
    if (!source.includes(pattern)) failures.push(`${label} missing required marker: ${pattern}`);
  }
};

const placesSource = read("src/data/places.beijing.ts");
let osmPlacesSource = "";
let fullOsmSource = "";
try {
  osmPlacesSource = read("src/data/places.beijing.osm.ts");
} catch {
  failures.push("Missing generated OpenStreetMap POI file: src/data/places.beijing.osm.ts");
}
try {
  fullOsmSource = read("public/data/beijing-osm-poi-full.json");
} catch {
  failures.push("Missing full OpenStreetMap POI index: public/data/beijing-osm-poi-full.json");
}
const placeTypeSource = read("src/types/place.ts");
const agentsSource = read("AGENTS.md");
const appSource = read("src/App.tsx");
const shellSource = read("src/components/layout/AppShell.tsx");
const sidebarSource = read("src/components/layout/ConsoleSidebar.tsx");
const cssSource = read("src/index.css");
const planEntrySource = readOptional("src/pages/PlanEntryPage.tsx");
const footprintSource = readOptional("src/pages/FootprintPage.tsx");
const authFormSource = readOptional("src/components/auth/AuthForm.tsx");
const planningComposerSource = readOptional("src/components/planning/PlanningComposer.tsx");
const uiButtonSource = readOptional("src/components/ui/Button.tsx");
const planSessionServiceSource = readOptional("src/services/planSessionService.ts");
const planSessionTypeSource = readOptional("src/types/planSession.ts");
const serviceHealthServiceSource = readOptional("src/services/serviceHealthService.ts");
const serviceHealthProbeSource = readOptional("src/services/serviceHealthProbeService.ts");
const feedbackServiceSource = readOptional("src/services/feedbackService.ts");
const agentRuntimeSource = readOptional("src/services/agentRuntimeService.ts");
const agentToolsSource = readOptional("src/services/agentTools.ts");
const mapServiceSource = readOptional("src/services/mapService.ts");
const travelAgentFunctionSource = readOptional("supabase/functions/travel-agent/index.ts");
const vitestConfigSource = readOptional("vitest.config.ts");
const packageSource = readOptional("package.json");
const agentConsoleE2eSource = readOptional("tests/e2e/agent-console.spec.ts");

const localPlaceCount = (placesSource.match(/\bp\("/g) ?? []).length;
let osmPlaceCount = 0;
let fullOsmPlaceCount = 0;
if (localPlaceCount < 80) {
  failures.push(`Beijing curated dataset has ${localPlaceCount} local places; launch harness requires at least 80.`);
}

if (osmPlacesSource) {
  osmPlaceCount = (osmPlacesSource.match(/\bid: "osm-/g) ?? []).length;
  if (osmPlaceCount < 120) {
    failures.push(`OpenStreetMap Beijing POI dataset has ${osmPlaceCount} places; launch harness requires at least 120.`);
  }
  requireIncludes("OpenStreetMap POI dataset", osmPlacesSource, [
    "© OpenStreetMap contributors",
    "Open Database License",
    "curationStatus: \"needsReview\"",
  ]);
}

if (fullOsmSource) {
  try {
    const fullOsm = JSON.parse(fullOsmSource);
    fullOsmPlaceCount = Array.isArray(fullOsm) ? fullOsm.length : 0;
    if (fullOsmPlaceCount < 1000) {
      failures.push(`Full OpenStreetMap Beijing POI index has ${fullOsmPlaceCount} places; launch harness requires at least 1000.`);
    }
    requireIncludes("Full OpenStreetMap POI index", fullOsmSource, [
      "© OpenStreetMap contributors",
      "Open Database License",
      "\"curationStatus\": \"needsReview\"",
    ]);
  } catch (error) {
    failures.push(`Full OpenStreetMap POI index is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}

requireIncludes("Place type", placeTypeSource, [
  "imageRightsNote",
  "lastVerifiedAt",
  "curationStatus",
  "secondStopNote",
]);

requireIncludes("AGENTS.md", agentsSource, [
  "Production Ready",
  "Harness Pass",
  "Launchable",
  "失败判定",
]);

requireIncludes("Production routes", appSource, [
  "lazy(",
  "Suspense",
  "import(\"./services/appDataService\")",
  "import(\"./services/placeService\")",
  "path=\"/\"",
  "path=\"/plan\"",
  "path=\"/planner\"",
  "path=\"/inspiration\"",
]);

const requiredConsoleRoutes = [
  { path: 'path="/app"', label: "Console home (/app)" },
  { path: 'path="/app/explore"', label: "Console explore (/app/explore)" },
  { path: 'path="/app/trips"', label: "Console trips (/app/trips)" },
  { path: 'path="/app/settings"', label: "Console settings (/app/settings)" },
];

for (const { path, label } of requiredConsoleRoutes) {
  if (!appSource.includes(path)) {
    failures.push(`App.tsx missing console route: ${label} [pattern: ${path}]`);
  }
}

requireIncludes("AppShell navigation", shellSource, [
  "ConsoleSidebar",
  "ConsoleMobileNav",
  "dashboard-topbar",
  "/",
]);
requireIncludes("Console sidebar navigation", sidebarSource, [
  "首页",
  "探索",
  "行程单",
  "设置",
]);
if (sidebarSource.includes("随机推荐") || sidebarSource.includes("收藏")) {
  failures.push("Console sidebar still exposes removed random or wishlist navigation.");
}

requireIncludes("Plan entry", planEntrySource, [
  "PlanningComposer",
  "chatHome",
  "今天想去哪玩？",
]);

requireIncludes("Footprint page", footprintSource, [
  "footprint-map-panel",
  "footprint-search",
  "searchResults",
]);

requireIncludes("Auth form", authFormSource, [
  "AuthForm",
  "用户协议",
  "隐私政策",
  "authService",
]);

requireIncludes("Planning composer", planningComposerSource, [
  "解析攻略",
  "搜索目的地",
  "上传图片",
  "/planner?destination=",
]);

requireIncludes("Shared button", uiButtonSource, [
  "primary",
  "secondary",
  "ghost",
  "destructive",
]);

requireIncludes("Plan session service", planSessionServiceSource, [
  "plan_sessions",
  "getLatestPlanSession",
  "savePlanSession",
  "clearPlanSession",
  "companion",
  "budget_level",
]);

requireIncludes("Plan session type", planSessionTypeSource, [
  "companion",
  "budgetLevel",
  "sourceAudit",
]);

requireIncludes("Service health presentation", serviceHealthServiceSource, [
  "checking",
  "reachable",
  "not_configured",
]);

requireIncludes("Service health probe", serviceHealthProbeSource, [
  "degraded",
  "unreachable",
]);

requireIncludes("Feedback service", feedbackServiceSource, [
  "feedback_items",
  "submitFeedback",
  "getFeedbackItems",
]);

requireIncludes("Agent runtime", agentRuntimeSource, [
  "/travel-agent",
  "generationSource",
  "mapState",
  "HTTP ${response.status}",
  "fetch.bind(globalThis)",
]);
requireIncludes("Agent tools", agentToolsSource, [
  "planningIntentService",
  "planningIntentService.resolve",
]);
requireIncludes("Map service", mapServiceSource, [
  "source: \"rules\"",
  "cityNameFor",
]);
requireIncludes("Travel agent Edge Function", travelAgentFunctionSource, [
  "Deno.serve",
  "llm-proxy",
  "sourceAudit",
  "mapState",
  "不替换成其他地点",
]);
requireIncludes("Vitest boundary", vitestConfigSource, ["tests/e2e/**"]);
requireIncludes("Agent console commands", packageSource, ["test:agent-console", "screenshots:agent-console"]);
requireIncludes("Agent console E2E", agentConsoleE2eSource, [
  "generationSource",
  "travel-agent",
  "探索",
  "足迹",
  "折叠侧边栏",
  "scrollWidth",
]);

requireIncludes("Visual tokens", cssSource, [
  "dashboard-page",
  "dashboard-topbar",
  "chat-home-page",
  "footprint-map-panel",
  "settings-clean-page",
  "data-theme=\"day\"",
  "data-theme=\"night\"",
  "--ground-rgb: 255 255 255",
  "--ground-blue-rgb: 255 255 255",
  "--surface-rgb: 255 255 255",
  "--primary-rgb: 32 184 232",
  "--ink-rgb: 18 32 31",
  "--radius-panel: 24px",
  "--workspace-width: 1080px",
  "--content-width: 900px",
]);

[
  "system",
  "light",
  "dark",
  "monet-garden",
  "monet-water",
].forEach((marker) => {
  if (cssSource.includes(`data-theme="${marker}"`)) failures.push(`CSS must not retain old runtime theme selector: ${marker}`);
});
[
  ".landing-hero-inner",
  ".landing-how-inner",
  ".landing-copy",
  ".landing-actions",
  ".landing-how-copy",
  ".travel-object-stage",
  ".travel-stage-disc",
  ".travel-object-",
  ".planning-disc",
  ".animal-action",
  ".island-panel",
  ".wood-tag",
].forEach((marker) => {
  if (cssSource.includes(marker)) failures.push(`CSS must not retain old landing selector: ${marker}`);
});

if (failures.length) {
  console.error("Harness check failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`Harness check passed: ${localPlaceCount} curated Beijing places, ${osmPlaceCount} bundled OpenStreetMap POI candidates, ${fullOsmPlaceCount} full OpenStreetMap POI records, and launch metadata are present.`);
