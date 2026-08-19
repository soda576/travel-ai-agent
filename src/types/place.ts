export type CostLevel = "free" | "low" | "medium" | "high";
export type IndoorOutdoor = "indoor" | "outdoor" | "mixed";
export type CrowdLevel = "low" | "medium" | "high";
export type CurationStatus = "curated" | "needsReview" | "amapCandidate";

export type Place = {
  id: string;
  name: string;
  cityId: string;
  district: string;
  address: string;
  lat?: number;
  lng?: number;
  categories: string[];
  tags: string[];
  description: string;
  recommendation: string;
  bestFor: string[];
  suitableWeather: string[];
  suitableTime: string[];
  estimatedDurationHours: number;
  estimatedCostLevel: CostLevel;
  estimatedCostText: string;
  indoorOutdoor: IndoorOutdoor;
  crowdLevel: CrowdLevel;
  reservationRequired: boolean;
  openingHoursText: string;
  photoUrl?: string;
  imageRightsNote?: string;
  lastVerifiedAt?: string;
  verificationSource?: string;
  curationStatus?: CurationStatus;
  secondStopNote?: string;
  nearbyPlaceIds?: string[];
  aliases?: string[];
  isHiddenGem?: boolean;
  isDateFriendly?: boolean;
  isFamilyFriendly?: boolean;
  isNightFriendly?: boolean;
};

export type PlaceCategory =
  | "公园自然"
  | "博物馆"
  | "美术馆"
  | "展览"
  | "Citywalk"
  | "胡同街区"
  | "手工体验"
  | "温泉"
  | "咖啡"
  | "书店"
  | "市集"
  | "夜游"
  | "情侣约会"
  | "工业园区"
  | "亲子";
