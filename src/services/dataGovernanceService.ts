import type { Place } from "../types/place";

export type PlaceAuditBadge = {
  isCurated: boolean;
  badgeText: string;
  requiresVerificationNote: boolean;
  attributionText: string;
  sourceType: "curated" | "osm" | "amap";
};

export const dataGovernanceService = {
  getAuditBadge(place: Place): PlaceAuditBadge {
    const isCurated = place.curationStatus === "curated";

    if (isCurated) {
      return {
        isCurated: true,
        badgeText: "人工复核精选地点",
        requiresVerificationNote: false,
        attributionText: "「去哪玩」编辑团队复核",
        sourceType: "curated",
      };
    }

    const isAmap = place.id.startsWith("amap-");

    return {
      isCurated: false,
      badgeText: isAmap ? "高德 POI 扩展候选" : "OpenStreetMap 开放候选",
      requiresVerificationNote: true,
      attributionText: isAmap ? "来自高德地图服务" : "© OpenStreetMap contributors (ODbL 许可)",
      sourceType: isAmap ? "amap" : "osm",
    };
  },
};
