import type { GuideWriterInput, DetailedGuide } from "./guide-schema.ts";

const nextDate = (value: string) => {
  const date = new Date(`${value}T12:00:00+08:00`);
  date.setDate(date.getDate() + 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const datesBetween = (start: string, end: string) => {
  const dates: string[] = [];
  let cursor = start;
  while (cursor && cursor <= end && dates.length < 14) {
    dates.push(cursor);
    cursor = nextDate(cursor);
  }
  return dates.length ? dates : [start || end || ""];
};

const inputLabel = (value: string | undefined) => value ?? "未确认";

export const writeDetailedGuide = (input: GuideWriterInput): DetailedGuide => {
  const destination = input.state.destination ?? "用户目的地";
  const startDate = input.state.startDate ?? "";
  const endDate = input.state.endDate ?? startDate;
  const weatherFor = (date: string) => input.weatherByDate.find((item) => item.date === date) ?? {
    date,
    status: "forecast-unavailable" as const,
    description: "暂无可靠预报",
    advice: "临近出发确认天气；未使用当前天气替代。",
    source: "unavailable" as const,
  };
  const placeEvidence = input.evidence.filter((item) => item.relatedPlaceNames.some((name) => name === destination));
  const placeEvidenceIds = placeEvidence.map((item) => item.id);
  const facts = input.verifiedFacts ?? [];
  const openingHoursFact = facts.find((fact) => fact.kind === "opening_hours");
  const reservationFact = facts.find((fact) => fact.kind === "reservation");
  const ticketPriceFact = facts.find((fact) => fact.kind === "ticket_price");
  const reservationChecklist = [
    ...(openingHoursFact ? [`官方开放时间：${openingHoursFact.value}`] : []),
    ...(reservationFact ? [`预约要求：${reservationFact.value}`] : []),
    ...(openingHoursFact || reservationFact ? [] : ["出发前查看目的地官方开放时间和预约要求；没有证据时不写具体票价或营业时间。"]),
  ];
  const budgetBreakdown = ticketPriceFact
    ? [{ label: "门票/预估费用", amountText: ticketPriceFact.value, evidenceIds: ticketPriceFact.evidenceIds }]
    : [{ label: "交通与现场消费", amountText: `按${inputLabel(input.state.budgetLevel)}控制；具体金额待来源核验。`, evidenceIds: [] }];
  const days = datesBetween(startDate, endDate).map((date, index) => ({
    date,
    title: `${destination} 第 ${index + 1} 天`,
    weather: weatherFor(date),
    segments: [
      { startTime: "09:30", title: `前往 ${destination}`, placeName: destination, description: "先查看官方开放与预约信息，再开始游览。", route: index === 0 ? input.routes[0] : undefined, evidenceIds: placeEvidenceIds },
      { startTime: "12:30", title: "午餐与休息", description: `在${destination}周边选择现场可核验的餐饮区域，不编造商户。`, evidenceIds: [] },
      { startTime: "14:30", title: "天气与拥挤度备选", description: weatherFor(date).status === "available" ? weatherFor(date).advice : "尚无可靠预报，临近出发时再决定室内或户外路线。", evidenceIds: weatherFor(date).status === "available" ? [`weather-${date}`] : [] },
    ],
  }));
  return {
    schemaVersion: "detailed-guide.v1",
    overview: `围绕${destination}的详细周末规划，正文只使用已确认条件和可核验来源。`,
    confirmedInputs: {
      destination,
      startDate,
      endDate,
      partySize: inputLabel(input.state.partySize),
      origin: inputLabel(input.state.origin),
      transportMode: inputLabel(input.state.transportMode),
      budgetLevel: inputLabel(input.state.budgetLevel),
      preferences: input.state.preferences,
    },
    reservationChecklist,
    days,
    diningAreaAdvice: [`优先选择${destination}周边可现场核验的餐饮区域，不写未经检索确认的商户。`],
    budgetBreakdown,
    alternatives: ["天气、预约或拥挤度不合适时，改用已核验的室内备选；当前没有白名单外地点。"],
    pitfalls: ["热门地点客流较大，建议提前规划并错峰前往。", "路线、天气和营业信息需在对应日期重新确认。"],
    map: {
      state: input.mapState,
      note: input.mapState === "live" ? "高德已返回真实起终点路线。" : input.mapState === "estimated" ? "仅部分定位可核验，未标记为实时路线。" : "没有可核验的完整路线。",
      routes: input.routes,
    },
    sourceAudit: input.sourceAudit,
    generatedAt: new Date().toISOString(),
  };
};

export type OptionalLlmWriter = (input: GuideWriterInput) => Promise<{ result?: unknown; provider?: string; model?: string } | undefined>;

export type GuideWriterResult = {
  guide: DetailedGuide;
  generationSource: "ai" | "rules";
  provider: string;
  model: string;
};

const isObject = (value: unknown): value is Record<string, unknown> => Boolean(value && typeof value === "object");
const isString = (value: unknown): value is string => typeof value === "string";
const isWeatherStatus = (value: unknown) => value === "available" || value === "forecast-unavailable" || value === "error";
const isMapState = (value: unknown) => value === "live" || value === "estimated" || value === "unavailable";
const isRoute = (value: unknown) => isObject(value)
  && isString(value.id)
  && isString(value.title)
  && isString(value.costText)
  && isString(value.detail)
  && typeof value.durationMinutes === "number"
  && Number.isFinite(value.durationMinutes)
  && value.source === "amap";
const isSourceAudit = (value: unknown) => isObject(value)
  && isString(value.id)
  && isString(value.label)
  && isString(value.source)
  && (value.status === "ready" || value.status === "fallback" || value.status === "missing-config" || value.status === "error")
  && isString(value.detail);

export const isDetailedGuideShape = (value: unknown): value is DetailedGuide => {
  if (!isObject(value) || value.schemaVersion !== "detailed-guide.v1") return false;
  const inputs = isObject(value.confirmedInputs) ? value.confirmedInputs : undefined;
  const map = isObject(value.map) ? value.map : undefined;
  if (!isString(value.overview) || !inputs || !map
    || !isString(inputs.destination) || !isString(inputs.startDate) || !isString(inputs.endDate)
    || !isString(inputs.partySize) || !isString(inputs.origin) || !isString(inputs.transportMode)
    || !isString(inputs.budgetLevel) || !Array.isArray(inputs.preferences) || !inputs.preferences.every(isString)
    || !Array.isArray(value.reservationChecklist) || !value.reservationChecklist.every(isString)
    || !Array.isArray(value.diningAreaAdvice) || !value.diningAreaAdvice.every(isString)
    || !Array.isArray(value.alternatives) || !value.alternatives.every(isString)
    || !Array.isArray(value.pitfalls) || !value.pitfalls.every(isString)
    || !Array.isArray(value.budgetBreakdown)
    || !value.budgetBreakdown.every((item) => isObject(item) && isString(item.label) && isString(item.amountText) && Array.isArray(item.evidenceIds) && item.evidenceIds.every(isString))
    || !Array.isArray(value.days)
    || !value.days.every((day) => {
      if (!isObject(day) || !isString(day.date) || !isString(day.title) || !isObject(day.weather) || !Array.isArray(day.segments)) return false;
      if (!isString(day.weather.date) || !isWeatherStatus(day.weather.status) || !isString(day.weather.description) || !isString(day.weather.advice)) return false;
      return day.segments.every((segment) => isObject(segment)
        && isString(segment.startTime)
        && isString(segment.title)
        && isString(segment.description)
        && Array.isArray(segment.evidenceIds)
        && segment.evidenceIds.every(isString)
        && (segment.placeName === undefined || isString(segment.placeName))
        && (segment.route === undefined || isRoute(segment.route)));
    })
    || !isMapState(map.state) || !isString(map.note) || !Array.isArray(map.routes) || !map.routes.every(isRoute)
    || !Array.isArray(value.sourceAudit) || !value.sourceAudit.every(isSourceAudit) || !isString(value.generatedAt)) return false;
  return true;
};

export const writeGuideWithOptionalLlm = async (input: GuideWriterInput, llmWriter?: OptionalLlmWriter): Promise<GuideWriterResult> => {
  if (llmWriter) {
    try {
      const response = await llmWriter(input);
      if (response?.result && isDetailedGuideShape(response.result)) {
        return {
          guide: response.result,
          generationSource: "ai",
          provider: response.provider ?? "llm-proxy",
          model: response.model ?? "unknown",
        };
      }
    } catch {
      // Fall through to the deterministic writer with an explicit rules source.
    }
  }
  return { guide: writeDetailedGuide(input), generationSource: "rules", provider: "rules", model: "deterministic-guide-writer-v1" };
};
