import type { Place } from "./place";

export type GeoPoint = {
  lat: number;
  lng: number;
  label?: string;
  source?: "amap" | "mock" | "rules";
};

export type RouteOption = {
  id: string;
  mode: "subway" | "taxi" | "driving" | "walking" | "cycling";
  title: string;
  durationMinutes: number;
  costText: string;
  detail: string;
  warnings?: string[];
  distanceMeters?: number;
  source: "amap" | "mock" | "rules";
};

export type TimelineItem = {
  time: string;
  title: string;
  description: string;
  icon: string;
};

export type GuidePlan = {
  place: Place;
  generationSource: "ai" | "rules";
  isRecommendedToday: boolean;
  rating: number;
  weatherAdvice: string;
  timeline: TimelineItem[];
  mapPoints: Array<{ label: string; placeName: string; note: string }>;
  transportOptions: RouteOption[];
  pitfalls: string[];
  secondStop?: Place;
  alternativePlace?: Place;
  originPoint?: GeoPoint;
  destinationPoint?: GeoPoint;
};
