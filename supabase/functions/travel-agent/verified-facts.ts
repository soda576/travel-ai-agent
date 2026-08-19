import type { EvidenceItem, VerifiedFact } from "./contracts.ts";

export type PreciseClaim = {
  kind: VerifiedFact["kind"];
  claim: string;
};

const TIME_RE = /\d{1,2}:\d{2}(?:[–—-]\d{1,2}:\d{2})?/;
const PRICE_RE = /(?:¥|￥)?\d+(?:\.\d+)?\s*元/;
const RESERVATION_RE = /必须(?:提前|实名|网上)?预约|需(?:要|提前|实名|网上)?预约|建议预约|无需预约|不需预约|不用预约/;

/**
 * Extracts the precise facts that must never be invented: concrete opening
 * hours, amounts in yuan, and reservation requirements. Reservation claims
 * keep their affirmative/negative wording so conflicting sources cancel out.
 */
export const extractPreciseClaims = (text: string): PreciseClaim[] => {
  const claims: PreciseClaim[] = [];
  const time = text.match(TIME_RE);
  if (time) claims.push({ kind: "opening_hours", claim: time[0] });
  const price = text.match(PRICE_RE);
  if (price) claims.push({ kind: "ticket_price", claim: price[0] });
  const reservation = text.match(RESERVATION_RE);
  if (reservation) claims.push({ kind: "reservation", claim: reservation[0] });
  return claims;
};

const timeTokens = (value: string) => [...value.matchAll(/\d{1,2}:\d{2}/g)].map((match) => match[0]);
const numberTokens = (value: string) => [...value.matchAll(/\d+(?:\.\d+)?/g)].map((match) => match[0]);

const normalizeValue = (value: string) => value.replace(/\s+/g, "").toLowerCase();
const reservationPolarity = (value: string) => {
  if (/无需预约|不需预约|不用预约/.test(value)) return "not_required";
  if (/必须(?:提前|实名|网上)?预约|需(?:要|提前|实名|网上)?预约|建议预约/.test(value)) return "required";
  return undefined;
};

const normalizedFactValue = (fact: VerifiedFact) =>
  fact.kind === "reservation" ? reservationPolarity(fact.value) ?? normalizeValue(fact.value) : normalizeValue(fact.value);

/**
 * Whether a precise claim is supported by the verified facts. For times and
 * prices the numeric tokens must overlap; reservation wording must have the
 * same affirmative/negative meaning as the verified fact.
 */
export const supportsClaim = (kind: VerifiedFact["kind"], claim: string, facts: VerifiedFact[]): boolean => {
  const fact = facts.find((item) => item.kind === kind);
  if (!fact) return false;
  if (kind === "opening_hours") return timeTokens(claim).some((token) => timeTokens(fact.value).includes(token));
  if (kind === "ticket_price") return numberTokens(claim).some((token) => numberTokens(fact.value).includes(token));
  const claimPolarity = reservationPolarity(claim);
  return Boolean(claimPolarity && claimPolarity === reservationPolarity(fact.value));
};

type CuratedPlaceFacts = {
  openingHoursText?: string;
  reservationRequired?: boolean;
  estimatedCostText?: string;
};

/**
 * Builds verified facts from curated place data and official search evidence.
 * When several sources disagree about the same kind, that kind is dropped
 * entirely instead of picking one side.
 */
export const buildVerifiedFacts = (evidence: EvidenceItem[], place?: CuratedPlaceFacts): VerifiedFact[] => {
  const checkedAt = new Date().toISOString();
  const facts: VerifiedFact[] = [];
  if (place?.openingHoursText) {
    facts.push({ kind: "opening_hours", value: place.openingHoursText, evidenceIds: [], authority: "curated", checkedAt });
  }
  if (place?.reservationRequired !== undefined) {
    facts.push({ kind: "reservation", value: place.reservationRequired ? "需要预约" : "无需预约", evidenceIds: [], authority: "curated", checkedAt });
  }
  if (place?.estimatedCostText) {
    facts.push({ kind: "ticket_price", value: place.estimatedCostText, evidenceIds: [], authority: "curated", checkedAt });
  }
  for (const item of evidence) {
    if (item.sourceType !== "official") continue;
    for (const { kind, claim } of extractPreciseClaims(item.summary)) {
      facts.push({ kind, value: claim, evidenceIds: [item.id], authority: "official", checkedAt });
    }
  }
  const byKind = new Map<VerifiedFact["kind"], VerifiedFact[]>();
  for (const fact of facts) {
    const group = byKind.get(fact.kind) ?? [];
    group.push(fact);
    byKind.set(fact.kind, group);
  }
  const resolved: VerifiedFact[] = [];
  for (const [kind, group] of byKind) {
    const distinct = new Set(group.map(normalizedFactValue));
    if (distinct.size === 1) resolved.push(group[0]);
    // Conflicting sources: keep no precise fact for this kind.
  }
  return resolved;
};
