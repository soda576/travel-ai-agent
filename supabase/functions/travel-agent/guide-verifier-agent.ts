import type { EvidenceItem, PlanningState, VerifiedFact } from "./contracts.ts";
import { canonicalPlaceName, type DetailedGuide } from "./guide-schema.ts";
import { extractPreciseClaims, supportsClaim } from "./verified-facts.ts";

export type GuideVerification = {
  ok: boolean;
  errors: string[];
  warnings: string[];
  checkedAt: string;
  rewriteCount: number;
};

export const verifyDetailedGuide = (
  guide: DetailedGuide,
  context: { state: PlanningState; allowedPlaceNames: string[]; evidence: EvidenceItem[]; verifiedFacts?: VerifiedFact[] },
  rewriteCount = 0,
): GuideVerification => {
  const errors: string[] = [];
  const allowed = new Set(context.allowedPlaceNames.map(canonicalPlaceName));
  const verifiedFacts = context.verifiedFacts ?? [];
  const expectedDates = new Set<string>();
  let cursor = context.state.startDate ?? "";
  const endDate = context.state.endDate ?? cursor;
  while (cursor && cursor <= endDate && expectedDates.size < 14) {
    expectedDates.add(cursor);
    const date = new Date(`${cursor}T12:00:00+08:00`);
    date.setDate(date.getDate() + 1);
    cursor = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }
  if (guide.schemaVersion !== "detailed-guide.v1") errors.push("schemaVersion is invalid");
  if (guide.confirmedInputs.destination !== context.state.destination) errors.push("destination does not match confirmed input");
  if (guide.confirmedInputs.startDate !== context.state.startDate || guide.confirmedInputs.endDate !== context.state.endDate) errors.push("date range does not match confirmed input");
  for (const day of guide.days) {
    if (day.date < (context.state.startDate ?? "") || day.date > (context.state.endDate ?? "")) errors.push(`day ${day.date} is outside confirmed date range`);
    if (!expectedDates.has(day.date)) errors.push(`day ${day.date} is not part of the confirmed date range`);
    if (day.weather.date !== day.date) errors.push(`weather date does not match day ${day.date}`);
    for (const segment of day.segments) {
      if (segment.placeName && !allowed.has(canonicalPlaceName(segment.placeName))) errors.push(`place outside allowlist: ${segment.placeName}`);
      for (const evidenceId of segment.evidenceIds) if (!context.evidence.some((item) => item.id === evidenceId)) errors.push(`missing evidence: ${evidenceId}`);
      for (const { kind, claim } of extractPreciseClaims(segment.description)) {
        if (!supportsClaim(kind, claim, verifiedFacts)) errors.push(`precise fact not verified: ${claim}`);
      }
    }
  }
  if (expectedDates.size !== guide.days.length || [...expectedDates].some((date) => !guide.days.some((day) => day.date === date))) errors.push("guide does not cover the confirmed date range");
  if (guide.map.state === "live" && (guide.map.routes.length === 0 || guide.map.routes.some((route) => route.source !== "amap"))) errors.push("live map does not contain only verified AMap routes");
  if (guide.days.length === 0) errors.push("guide does not cover the confirmed date range");

  // Precise facts must never appear anywhere without verified support: scan the
  // overview, reservation checklist, pitfalls and budget breakdown too.
  const scanTexts = [
    guide.overview,
    ...guide.reservationChecklist,
    ...guide.pitfalls,
    ...guide.diningAreaAdvice,
    ...guide.budgetBreakdown.map((item) => item.amountText),
  ];
  for (const text of scanTexts) {
    for (const { kind, claim } of extractPreciseClaims(text)) {
      if (!supportsClaim(kind, claim, verifiedFacts)) errors.push(`precise fact not verified: ${claim}`);
    }
  }

  return { ok: errors.length === 0, errors, warnings: guide.days.some((day) => day.weather.status !== "available") ? ["some dates have no reliable forecast"] : [], checkedAt: new Date().toISOString(), rewriteCount };
};

export const rewriteAtMostOnce = <T>(draft: T, rewrite: (draft: T) => T, verification: GuideVerification) =>
  verification.ok ? { draft, verification } : { draft: rewrite(draft), verification: { ...verification, rewriteCount: 1 } };
