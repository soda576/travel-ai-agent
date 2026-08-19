import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const mode = process.argv.includes("--full") ? "full" : "travel";
const curatedSource = readFileSync(resolve(root, "src/data/places.beijing.ts"), "utf8");
const curatedNames = new Set([...curatedSource.matchAll(/p\("[^"]+",\s*"([^"]+)"/g)].map((match) => match[1]));

const bbox = "39.4,115.7,41.1,117.4";
const travelQuery = `
[out:json][timeout:90];
(
  nwr["name"]["tourism"~"^(attraction|museum|gallery|viewpoint|zoo|theme_park|aquarium|artwork)$"](${bbox});
  nwr["name"]["historic"](${bbox});
  nwr["name"]["leisure"~"^(park|garden|nature_reserve)$"](${bbox});
  nwr["name"]["amenity"~"^(arts_centre|theatre|cinema|library|community_centre|public_bookcase)$"](${bbox});
  nwr["name"]["shop"="books"](${bbox});
);
out center 320;
`;
const fullQuery = `
[out:json][timeout:180];
(
  nwr["name"]["amenity"](${bbox});
  nwr["name"]["shop"](${bbox});
  nwr["name"]["tourism"](${bbox});
  nwr["name"]["leisure"](${bbox});
  nwr["name"]["historic"](${bbox});
  nwr["name"]["office"](${bbox});
  nwr["name"]["craft"](${bbox});
  nwr["name"]["healthcare"](${bbox});
  nwr["name"]["sport"](${bbox});
  nwr["name"]["man_made"](${bbox});
);
out center;
`;
const query = mode === "full" ? fullQuery : travelQuery;

const endpoint = "https://overpass-api.de/api/interpreter";

const toSlug = (value) =>
  value
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 60);

const q = (value) => JSON.stringify(String(value ?? ""));

const categoryFor = (tags) => {
  if (tags.tourism === "museum") return ["博物馆"];
  if (tags.tourism === "gallery") return ["美术馆", "展览"];
  if (tags.tourism === "zoo" || tags.tourism === "aquarium") return ["亲子", "公园自然"];
  if (tags.tourism === "theme_park") return ["景点", "亲子"];
  if (tags.tourism === "viewpoint" || tags.tourism === "attraction") return ["景点", "Citywalk"];
  if (tags.historic) return ["景点", "Citywalk"];
  if (tags.leisure === "park" || tags.leisure === "garden" || tags.leisure === "nature_reserve") return ["公园自然"];
  if (tags.amenity === "library" || tags.shop === "books" || tags.amenity === "public_bookcase") return ["书店"];
  if (tags.amenity === "theatre" || tags.amenity === "cinema" || tags.amenity === "arts_centre") return ["展览"];
  if (tags.amenity === "restaurant" || tags.amenity === "cafe" || tags.amenity === "bar" || tags.amenity === "fast_food") return ["咖啡"];
  if (tags.shop) return ["Citywalk"];
  if (tags.healthcare) return ["Citywalk"];
  if (tags.office) return ["Citywalk"];
  return ["Citywalk"];
};

const tagsFor = (tags, categories) => {
  const values = new Set(["OSM", "公开地图", "需复核", ...categories]);
  if (tags.historic) values.add("历史");
  if (tags.tourism === "artwork") values.add("艺术");
  if (tags.tourism === "viewpoint") values.add("观景");
  if (tags.leisure) values.add("散步");
  if (tags.amenity === "library" || tags.shop === "books") values.add("阅读");
  if (tags.amenity === "theatre" || tags.amenity === "arts_centre") values.add("文化");
  return [...values].slice(0, 8);
};

const indoorOutdoorFor = (tags) => {
  if (tags.leisure || tags.tourism === "viewpoint" || tags.historic) return "outdoor";
  if (tags.tourism === "museum" || tags.tourism === "gallery" || tags.amenity || tags.shop) return "indoor";
  return "mixed";
};

const costFor = (tags) => {
  if (tags.fee === "no") return ["free", "免费或以现场为准"];
  if (tags.fee === "yes") return ["medium", "票价以官方或现场信息为准"];
  return ["low", "以官方或现场信息为准"];
};

const bestFor = (categories, tags) => {
  const people = new Set(["朋友", "一个人"]);
  if (categories.includes("亲子") || tags.tourism === "zoo" || tags.tourism === "theme_park") people.add("亲子");
  if (categories.includes("公园自然") || tags.leisure) people.add("家人");
  if (categories.includes("美术馆") || categories.includes("书店") || tags.tourism === "gallery") people.add("情侣");
  return [...people].slice(0, 4);
};

const descriptionFor = (name, categories) =>
  `${name} 是 OpenStreetMap 收录的北京${categories[0] ?? "周末"}地点，带有公开地图坐标，适合进入候选库后再做人工复核。`;

const recommendationFor = (name) =>
  `可作为真实 POI 候选补充到周末路线中；上线推荐前请复核开放状态、门票、图片授权和是否适合当前行程。`;

const primaryOsmClass = (tags) => {
  for (const key of ["tourism", "amenity", "shop", "leisure", "historic", "office", "craft", "healthcare", "sport", "man_made"]) {
    if (tags[key]) return `${key}:${tags[key]}`;
  }
  return "poi";
};

const response = await fetch(`${endpoint}?${new URLSearchParams({ data: query }).toString()}`, {
  headers: {
    Accept: "application/json",
    "User-Agent": "qunawan-production-data-import/0.1",
  },
});

if (!response.ok) {
  const details = await response.text();
  throw new Error(`Overpass request failed: ${response.status} ${response.statusText}\n${details.slice(0, 1200)}`);
}

const data = await response.json();
const seenNames = new Set(curatedNames);
const rows = [];

for (const element of data.elements ?? []) {
  const tags = element.tags ?? {};
  const name = tags["name:zh"] || tags.name;
  if (!name || seenNames.has(name)) continue;
  const lat = element.lat ?? element.center?.lat;
  const lng = element.lon ?? element.center?.lon;
  if (typeof lat !== "number" || typeof lng !== "number") continue;
  if (lat < 39.4 || lat > 41.1 || lng < 115.7 || lng > 117.4) continue;
  seenNames.add(name);

  const categories = categoryFor(tags);
  const placeTags = tagsFor(tags, categories);
  const indoorOutdoor = indoorOutdoorFor(tags);
  const [costLevel, costText] = costFor(tags);
  const id = `osm-${element.type}-${element.id}`;
  const address = tags["addr:full"] || tags["addr:street"] || `北京市 ${name} 周边（OpenStreetMap 坐标）`;
  const suitableWeather = indoorOutdoor === "indoor" ? ["雨天", "太热", "太冷", "阴天"] : ["晴天", "阴天"];
  const suitableTime = indoorOutdoor === "indoor" ? ["上午", "下午"] : ["上午", "下午", "傍晚"];

  rows.push({
    id,
    name,
    district: tags["addr:district"] || "北京",
    address,
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    categories,
    tags: placeTags,
    description: descriptionFor(name, categories),
    recommendation: recommendationFor(name),
    bestFor: bestFor(categories, tags),
    suitableWeather,
    suitableTime,
    estimatedDurationHours: indoorOutdoor === "outdoor" ? 2.5 : 2,
    estimatedCostLevel: costLevel,
    estimatedCostText: costText,
    indoorOutdoor,
    crowdLevel: "medium",
    reservationRequired: false,
    openingHoursText: tags.opening_hours || "以官方或现场公告为准，建议出发前二次确认",
    photoUrl: `gradient:${id}`,
    imageRightsNote: "POI 坐标与名称来自 © OpenStreetMap contributors；图片需使用自有、授权、用户上传或可商用素材。",
    lastVerifiedAt: "2026-06-23",
    curationStatus: "needsReview",
    secondStopNote: "OpenStreetMap 候选点尚未人工串联第二站；上线推荐前需复核周边路线。",
  });
}

rows.sort((a, b) => a.name.localeCompare(b.name, "zh-Hans-CN"));

if (mode === "full") {
  mkdirSync(resolve(root, "public/data"), { recursive: true });
  const fullRows = rows.map((place) => ({
    id: place.id,
    name: place.name,
    cityId: place.cityId,
    district: place.district,
    address: place.address,
    lat: place.lat,
    lng: place.lng,
    categories: place.categories,
    tags: place.tags,
    osmClass: primaryOsmClass((data.elements ?? []).find((element) => `osm-${element.type}-${element.id}` === place.id)?.tags ?? {}),
    source: "OpenStreetMap",
    license: "Open Database License",
    attribution: "© OpenStreetMap contributors",
    curationStatus: "needsReview",
    lastImportedAt: "2026-06-23",
  }));
  writeFileSync(resolve(root, "public/data/beijing-osm-poi-full.json"), `${JSON.stringify(fullRows, null, 2)}\n`);
  console.log(`Generated ${fullRows.length} full OpenStreetMap Beijing POI candidates.`);
  process.exit(0);
}

const lines = rows.slice(0, 240).map((place) => `  {
    id: ${q(place.id)},
    name: ${q(place.name)},
    cityId: "beijing",
    district: ${q(place.district)},
    address: ${q(place.address)},
    lat: ${place.lat},
    lng: ${place.lng},
    categories: ${JSON.stringify(place.categories)},
    tags: ${JSON.stringify(place.tags)},
    description: ${q(place.description)},
    recommendation: ${q(place.recommendation)},
    bestFor: ${JSON.stringify(place.bestFor)},
    suitableWeather: ${JSON.stringify(place.suitableWeather)},
    suitableTime: ${JSON.stringify(place.suitableTime)},
    estimatedDurationHours: ${place.estimatedDurationHours},
    estimatedCostLevel: ${q(place.estimatedCostLevel)},
    estimatedCostText: ${q(place.estimatedCostText)},
    indoorOutdoor: ${q(place.indoorOutdoor)},
    crowdLevel: ${q(place.crowdLevel)},
    reservationRequired: ${place.reservationRequired},
    openingHoursText: ${q(place.openingHoursText)},
    photoUrl: ${q(place.photoUrl)},
    imageRightsNote: ${q(place.imageRightsNote)},
    lastVerifiedAt: ${q(place.lastVerifiedAt)},
    curationStatus: "needsReview",
    secondStopNote: ${q(place.secondStopNote)},
  }`);

const output = `import type { Place } from "../types/place";

// Generated by scripts/import-osm-beijing-poi.mjs from OpenStreetMap Overpass API.
// Data source: © OpenStreetMap contributors, available under the Open Database License.
// These entries are real public-map POI candidates, not manually curated travel recommendations.
// Keep curationStatus as "needsReview" until address, opening hours, ticketing, image rights, and route fit are manually checked.
export const beijingOsmPlaces: Place[] = [
${lines.join(",\n")}
];
`;

writeFileSync(resolve(root, "src/data/places.beijing.osm.ts"), output);
console.log(`Generated ${lines.length} OpenStreetMap Beijing POI candidates.`);
