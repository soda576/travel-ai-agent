import type { AgentQuestion, AgentRequest, AgentTurnAction, AgentTurnResult, EvidenceItem } from "../types/agent";
import type { DetailedGuide } from "../types/detailedGuide";
import type { PlanSession, PlanSourceAudit } from "../types/planSession";
import { placeService } from "./placeService";
import {
  createEmptyPlanningState,
  getMissingPlanningFields,
  isCompleteDateRange,
  normalizePlanningState,
  type BudgetLevel,
  type PlanningField,
  type PlanningPace,
  type PlanningState,
  type PartySize,
  type TransportMode,
} from "../types/planningState";

export type ProgressivePlanningOptions = {
  now?: Date;
};

const todayInShanghai = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(now);

const toDate = (year: number, month: number, day: number) =>
  `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

const addDays = (dateText: string, amount: number) => {
  const date = new Date(`${dateText}T12:00:00+08:00`);
  date.setDate(date.getDate() + amount);
  return toDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
};

const parseDateRange = (text: string, now: Date): { startDate: string; endDate: string } | undefined => {
  const today = todayInShanghai(now);
  if (/后天/.test(text)) {
    const target = addDays(today, 2);
    return { startDate: target, endDate: target };
  }
  if (/明天/.test(text)) {
    const target = addDays(today, 1);
    return { startDate: target, endDate: target };
  }
  if (/今天/.test(text)) return { startDate: today, endDate: today };

  const weekend = /周末|本周末/.test(text);
  const dateMatches = [...text.matchAll(/(?:(\d{4})[年\-/])?(\d{1,2})[月\-/](\d{1,2})日?/g)];
  if (dateMatches.length > 0) {
    const currentYear = Number(today.slice(0, 4));
    const parsed = dateMatches.slice(0, 2).map((match) => toDate(
      Number(match[1] ?? currentYear),
      Number(match[2]),
      Number(match[3]),
    ));
    return { startDate: parsed[0], endDate: parsed[1] ?? parsed[0] };
  }

  if (weekend) {
    const date = new Date(`${today}T12:00:00+08:00`);
    const day = date.getDay();
    const daysUntilSaturday = (6 - day + 7) % 7 || 7;
    const start = addDays(today, daysUntilSaturday);
    return { startDate: start, endDate: addDays(start, 1) };
  }

  const weekdayMatch = text.match(/周([一二三四五六日天])/);
  if (weekdayMatch) {
    const target = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 0, 天: 0 }[weekdayMatch[1] as "一" | "二" | "三" | "四" | "五" | "六" | "日" | "天"];
    const current = new Date(`${today}T12:00:00+08:00`);
    const daysAhead = ((target - current.getDay()) + 7) % 7 || 7;
    const value = addDays(today, daysAhead);
    return { startDate: value, endDate: value };
  }

  return undefined;
};

const parsePartySize = (text: string): PartySize | undefined => {
  if (/一个人|我自己|独自|单人|1\s*人/.test(text)) return "solo";
  if (/2\s*[至到\-~～]\s*3\s*人|两三个人|2\s*[-~～]\s*3/.test(text)) return "twoToThree";
  if (/4\s*[至到\-~～]\s*5\s*人|四五个人|4\s*[-~～]\s*5/.test(text)) return "fourToFive";
  if (/6\s*人以上|六人以上|多人|团队/.test(text)) return "sixPlus";
  if (/三个人|3\s*人/.test(text)) return "twoToThree";
  if (/四个人|五个人|4\s*人|5\s*人/.test(text)) return "fourToFive";
  if (/六个人|七个人|8\s*人/.test(text)) return "sixPlus";
  const number = text.match(/(?:人数|同行|共|有)\s*(\d{1,2})\s*人/);
  if (number) {
    const count = Number(number[1]);
    if (count <= 1) return "solo";
    if (count <= 3) return "twoToThree";
    if (count <= 5) return "fourToFive";
    return "sixPlus";
  }
  return undefined;
};

const parseTransport = (text: string): TransportMode | undefined => {
  if (/公共交通|地铁|公交|轨道/.test(text)) return "transit";
  if (/驾车|自驾|开车/.test(text)) return "driving";
  if (/打车|网约车|出租车/.test(text)) return "taxi";
  if (/步行|走路/.test(text)) return "walking";
  return undefined;
};

const parseBudget = (text: string): BudgetLevel | undefined => {
  if (/不限预算|预算不限|不设上限/.test(text)) return "unlimited";
  const amountMatch = text.match(/预算[^0-9]{0,8}(\d{2,5})\s*(?:元|块)?|(\d{2,5})\s*(?:元|块)/);
  const amount = amountMatch ? Number(amountMatch[1] ?? amountMatch[2]) : undefined;
  if (/100元以内|百元以内|省钱|低预算/.test(text) || (amount !== undefined && amount < 100)) return "under100";
  if (/100\s*(?:到|至|~|-|—)\s*300|三百以内/.test(text) || (amount !== undefined && amount <= 300)) return "100to300";
  if (/300\s*(?:到|至|~|-|—)\s*500|五百以内/.test(text) || (amount !== undefined && amount <= 500)) return "300to500";
  return undefined;
};

const parsePace = (text: string): PlanningPace | undefined => {
  if (/轻松|悠闲|不赶/.test(text)) return "relaxed";
  if (/紧凑|特种兵|多打卡/.test(text)) return "packed";
  if (/均衡|适中/.test(text)) return "balanced";
  return undefined;
};

const parsePreferences = (text: string) => {
  const values = [
    ["拍照", /拍照|出片/],
    ["吃喝", /吃喝|美食|餐厅/],
    ["亲子", /亲子|孩子|儿童/],
    ["室内", /室内|雨天备用|下雨/],
    ["户外", /户外|公园|徒步/],
    ["避开人多", /避开人多|人少|错峰/],
    ["小众", /小众|安静/],
  ] as const;
  return values.filter(([, pattern]) => pattern.test(text)).map(([label]) => label);
};

const parseDestination = (text: string): string | undefined => {
  const normalized = text.trim();
  if (/^(?:继续|接着(?:来)?|返回(?:刚才)?(?:的)?规划|刚才那个|恢复(?:刚才)?规划)[。！!？?]?$/i.test(normalized)) return undefined;
  if (/^(?:改成|调整为|换成|其实)\s*(?:周[一二三四五六日天]|今天|明天|后天|预算|\d+\s*人|从|出发地)/.test(normalized)) return undefined;
  const cleaned = text
    .replace(/^(我想去|我想在|想去|想玩|目的地是|去玩|帮我规划|帮我安排)\s*/g, "")
    .replace(/(?:从|出发地)[^，,。；;]+(?:出发)?/g, "")
    .replace(/(?:\d{4}[年\-/])?\d{1,2}[月\-/]\d{1,2}日?/g, "")
    .replace(/今天|明天|后天|周末|本周末/g, "")
    .replace(/(?:一个人|我自己|独自|单人|\d+\s*人|两三个人|四五个人|六人以上)/g, "")
    .replace(/(?:公共交通|地铁|公交|驾车|自驾|开车|打车|网约车|步行|走路)/g, "")
    .replace(/预算(?:提高到|改为|为|上限)?\s*\d{2,5}\s*(?:元|块)?/g, "")
    .replace(/(?:预算不限|不限预算|\d{2,5}\s*(?:元|块)|\d+\s*(?:到|至|~|-|—)\s*\d+\s*(?:元|块)?)/g, "")
    .replace(/(?:轻松|悠闲|不赶|紧凑|特种兵|均衡|拍照|出片|吃喝|美食|亲子|室内|户外|避开人多|小众)/g, "")
    .replace(/[，,。；;：:]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length >= 2 ? cleaned.slice(0, 80) : undefined;
};

const parseOriginText = (text: string): string | undefined => {
  const match = text.match(/(?:出发地|从)\s*[：:]?\s*([^，,。；;]+?)(?:出发|去|到目的地|$)/);
  const value = match?.[1]?.trim();
  return value && value.length >= 2 ? value.slice(0, 80) : undefined;
};

const applyMessage = (state: PlanningState, text: string, now: Date): PlanningState => {
  const next = { ...state };
  const destination = parseDestination(text);
  const partySize = parsePartySize(text);
  const dateRange = parseDateRange(text, now);
  const origin = parseOriginText(text);
  const transportMode = parseTransport(text);
  const budgetLevel = parseBudget(text);
  const pace = parsePace(text);
  const preferences = parsePreferences(text);
  if (destination) next.destination = destination;
  if (partySize) next.partySize = partySize;
  if (dateRange) {
    next.startDate = dateRange.startDate;
    next.endDate = dateRange.endDate;
  }
  if (origin) next.origin = origin;
  if (transportMode) next.transportMode = transportMode;
  if (budgetLevel) next.budgetLevel = budgetLevel;
  if (pace) next.pace = pace;
  if (preferences.length > 0) next.preferences = [...new Set([...next.preferences, ...preferences])];
  next.confirmed = false;
  return next;
};

const valueFor = (field: PlanningField, value: string | string[], state: PlanningState): PlanningState => {
  const next = { ...state, preferences: [...state.preferences] };
  const first = Array.isArray(value) ? value[0] : value;
  if (field === "partySize") next.partySize = first as PartySize;
  if (field === "transportMode") next.transportMode = first as TransportMode;
  if (field === "budgetLevel") next.budgetLevel = first as BudgetLevel;
  if (field === "pace") next.pace = first as PlanningPace;
  if (field === "preferences") next.preferences = Array.isArray(value) ? value : [value];
  if (field === "destination") next.destination = first;
  if (field === "origin") next.origin = first;
  next.confirmed = false;
  return next;
};

const applyAction = (state: PlanningState, action: AgentTurnAction, now: Date): PlanningState => {
  if (action.type === "message") return applyMessage(state, action.text, now);
  if (action.type === "select") return valueFor(action.field, action.value, state);
  if (action.type === "date-range") return { ...state, startDate: action.startDate, endDate: action.endDate, confirmed: false };
  if (action.type === "location") return {
    ...state,
    origin: action.label,
    originPoint: action.point,
    confirmed: false,
  };
  if (action.type === "edit") {
    const next = { ...state, confirmed: false };
    if (action.field === "partySize") next.partySize = undefined;
    if (action.field === "dateRange") {
      next.startDate = undefined;
      next.endDate = undefined;
    }
    if (action.field === "origin") {
      next.origin = undefined;
      next.originPoint = undefined;
    }
    if (action.field === "transportMode") next.transportMode = undefined;
    if (action.field === "budgetLevel") next.budgetLevel = undefined;
    if (action.field === "preferences") next.preferences = [];
    if (action.field === "pace") next.pace = undefined;
    return next;
  }
  return state;
};

const questionFor = (field: PlanningField): AgentQuestion => {
  if (field === "partySize") return {
    field,
    type: "single-select",
    prompt: "这次几个人出行？",
    options: [
      { value: "solo", label: "1 人" },
      { value: "twoToThree", label: "2–3 人" },
      { value: "fourToFive", label: "4–5 人" },
      { value: "sixPlus", label: "6 人以上" },
    ],
  };
  if (field === "dateRange") return { field, type: "date-range", prompt: "准备哪天出发？可以选择一天或一段日期。" };
  if (field === "origin") return { field, type: "location", prompt: "从哪里出发？请选择一个真实地点候选，路线才会使用真实坐标。", allowCustomText: true };
  if (field === "transportMode") return {
    field,
    type: "single-select",
    prompt: "更偏好哪种出行方式？",
    options: [
      { value: "transit", label: "公共交通" },
      { value: "driving", label: "驾车" },
      { value: "taxi", label: "打车" },
      { value: "walking", label: "步行优先" },
    ],
  };
  if (field === "budgetLevel") return {
    field,
    type: "single-select",
    prompt: "这次人均预算大概是多少？",
    options: [
      { value: "under100", label: "100 元内" },
      { value: "100to300", label: "100–300 元" },
      { value: "300to500", label: "300–500 元" },
      { value: "unlimited", label: "不限预算" },
    ],
  };
  if (field === "pace") return {
    field,
    type: "single-select",
    prompt: "希望行程节奏怎样？",
    options: [
      { value: "relaxed", label: "轻松留白" },
      { value: "balanced", label: "均衡安排" },
      { value: "packed", label: "尽量多逛" },
    ],
  };
  if (field === "preferences") return {
    field,
    type: "multi-select",
    prompt: "有什么偏好吗？可多选，也可以直接跳过。",
    options: [
      { value: "拍照", label: "拍照出片" },
      { value: "吃喝", label: "吃喝探索" },
      { value: "室内", label: "室内优先" },
      { value: "避开人多", label: "避开人多" },
      { value: "小众", label: "小众安静" },
    ],
  };
  return { field, type: "location", prompt: "想去哪里玩？" };
};

const partyLabel = (value?: PartySize) => ({
  solo: "1 人",
  twoToThree: "2–3 人",
  fourToFive: "4–5 人",
  sixPlus: "6 人以上",
} as Record<string, string>)[value ?? ""] ?? "未确认";

const budgetLabel = (value?: BudgetLevel) => ({
  under100: "100 元内",
  "100to300": "100–300 元",
  "300to500": "300–500 元",
  unlimited: "不限预算",
} as Record<string, string>)[value ?? ""] ?? "未确认";

const transportLabel = (value?: TransportMode) => ({
  transit: "公共交通",
  driving: "驾车",
  taxi: "打车",
  walking: "步行优先",
} as Record<string, string>)[value ?? ""] ?? "未确认";

const buildConfirmationMarkdown = (state: PlanningState) => [
  "### 已收集出行条件，请确认",
  "",
  `- 目的地：${state.destination}`,
  `- 人数：${partyLabel(state.partySize)}`,
  `- 日期：${state.startDate}${state.startDate === state.endDate ? "" : ` 至 ${state.endDate}`}`,
  `- 出发地：${state.origin}`,
  `- 交通：${transportLabel(state.transportMode)}`,
  `- 预算：${budgetLabel(state.budgetLevel ?? "unlimited")}`,
  `- 节奏：${state.pace === "relaxed" ? "轻松留白" : state.pace === "packed" ? "尽量多逛" : "均衡安排"}`,
  `- 偏好：${state.preferences.length > 0 ? state.preferences.join("、") : "不限"}`,
  "",
  "确认后我才会开始检索、核验路线和生成攻略。",
].join("\n");

const emptyEvidence = (): EvidenceItem[] => [];

const buildRuleGuide = (state: PlanningState, cityId: string): Extract<AgentTurnResult, { kind: "guide" }> => {
  const now = new Date().toISOString();
  const startDate = state.startDate ?? todayInShanghai();
  const endDate = state.endDate ?? startDate;
  const dayDates: string[] = [];
  let cursor = startDate;
  while (cursor <= endDate && dayDates.length < 14) {
    dayDates.push(cursor);
    cursor = addDays(cursor, 1);
  }
  const sourceAudit: PlanSourceAudit[] = [
    { id: "source-user-destination", label: state.destination ?? "目的地", source: "user", status: "ready", detail: "来自用户确认的目的地；地点事实仍需服务核验。" },
    { id: "source-weather-unavailable", label: "出行日期天气", source: "weather", status: "fallback", detail: "当前规则降级未取得对应日期可靠预报，不用当前天气代替。" },
    { id: "source-route-unavailable", label: "路线", source: "rules", status: "fallback", detail: "当前没有可核验的真实路线，未把估算坐标发送给高德。" },
  ];
  const timeline = [
    { time: "09:30", title: `前往 ${state.destination}`, description: "先确认官方开放与预约信息，再开始游览。", icon: "map-pin" },
    { time: "12:30", title: "午餐与休息", description: "只提供目的地区域建议，不编造未核验商户。", icon: "utensils" },
    { time: "14:30", title: "根据天气灵活调整", description: "若天气不适合户外，优先选择已核验的室内备选。", icon: "cloud-sun" },
  ];
  const curatedDestination = state.destination
    ? placeService.searchPlaces(state.destination, cityId).find((place) => place.curationStatus === "curated")
    : undefined;
  const selectedPlaceId = state.destinationCandidateId ?? curatedDestination?.id;
  const detailedGuide: DetailedGuide = {
    schemaVersion: "detailed-guide.v1",
    overview: `这是围绕${state.destination}的规则降级方案；真实营业、预约、天气和路线请以对应来源为准。`,
    confirmedInputs: {
      destination: state.destination ?? "",
      startDate,
      endDate,
      partySize: partyLabel(state.partySize),
      origin: state.origin ?? "",
      transportMode: transportLabel(state.transportMode),
      budgetLevel: budgetLabel(state.budgetLevel),
      preferences: state.preferences,
    },
    reservationChecklist: ["出发前查看目的地官方开放与预约要求；当前未核验具体票务。"],
    days: dayDates.map((date) => ({
      date,
      title: `${state.destination} 行程建议`,
      weather: { date, status: "forecast-unavailable", advice: "尚无该日期的可靠预报，请临近出发时查看天气服务。", source: "unavailable" },
      segments: timeline.map((item) => ({ startTime: item.time, title: item.title, placeName: state.destination, description: item.description, evidenceIds: [] })),
    })),
    diningAreaAdvice: [`优先在${state.destination}周边选择现场可核验的餐饮区域，不编造商户。`],
    budgetBreakdown: [{ label: "交通与现场消费", amountText: `按${budgetLabel(state.budgetLevel)}控制，具体金额待来源核验。`, evidenceIds: [] }],
    alternatives: ["若天气、拥挤度或预约不合适，改为已核验的室内地点；当前未写入未经核验的替代商户。"],
    pitfalls: ["热门地点可能需要提前预约。", "天气与营业信息请在对应日期重新确认。"],
    map: { state: "unavailable", note: "尚未取得真实起终点路线，地图保持不可用。", routes: [] },
    sourceAudit,
    generatedAt: now,
  };
  const planSession: PlanSession = {
    id: `ps-${crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`,
    cityId,
    destination: state.destination ?? "",
    origin: state.origin ?? "",
    date: startDate,
    endDate,
    companion: partyLabel(state.partySize),
    budgetLevel: state.budgetLevel ?? "unlimited",
    mode: "manual",
    theme: state.preferences.join("、") || "周末探索",
    candidatePlaceNames: state.destination ? [state.destination] : [],
    selectedPlaceIds: selectedPlaceId ? [selectedPlaceId] : [],
    summary: detailedGuide.overview,
    weatherAdvice: "尚无该日期的可靠预报，不用当前天气冒充未来天气。",
    budgetText: `按${budgetLabel(state.budgetLevel)}控制，具体金额待来源核验。`,
    timeline,
    transportOptions: [],
    sourceAudit,
    generatedAt: now,
    updatedAt: now,
    persistence: "local",
    generationSource: "rules",
    provider: "rules",
    model: "deterministic-progressive-v1",
    mapState: "unavailable",
    ...(state.originPoint ? { originPoint: state.originPoint } : {}),
  };
  return {
    version: "agent-turn.v2",
    kind: "guide",
    planningState: { ...state, confirmed: true, missingFields: [] },
    planSession,
    detailedGuide,
    verification: { ok: true, errors: [], warnings: ["当前规则降级未取得未来日期天气和路线"], checkedAt: now, rewriteCount: 0 },
    evidence: emptyEvidence(),
    sourceAudit,
    provider: "rules",
    model: "deterministic-progressive-v1",
    generationSource: "rules",
    mapState: "unavailable",
    suggestedTitle: state.destination,
    replyMarkdown: [
      `### ${state.destination} 周末出行方案`,
      "",
      "这是规则引擎生成的可执行起步方案。天气、预约、路线和金额均未用未经核验的信息补齐。",
      "",
      ...timeline.map((item) => `- **${item.time}** ${item.title}：${item.description}`),
      "",
      `生成来源：规则引擎（rules）；地图状态：暂无可核验路线。`,
    ].join("\n"),
  };
};

export const runProgressivePlanningTurn = (
  request: AgentRequest,
  options: ProgressivePlanningOptions = {},
): AgentTurnResult => {
  const now = options.now ?? new Date();
  const action = request.action ?? { type: "message", text: request.text };
  const startingState = normalizePlanningState(request.planningState ?? createEmptyPlanningState());
  let state = normalizePlanningState(applyAction(startingState, action, now));
  const missingFields = getMissingPlanningFields(state);
  state = { ...state, missingFields, revision: startingState.revision + 1, confirmed: false };

  if (action.type === "confirm" && missingFields.length === 0) return buildRuleGuide({ ...state, confirmed: true, missingFields: [] }, request.cityId);
  if (action.type === "edit" && (action.field === "budgetLevel" || action.field === "pace" || action.field === "preferences")) {
    const question = questionFor(action.field);
    return {
      version: "agent-turn.v2",
      kind: "clarification",
      planningState: state,
      question,
      sourceAudit: [],
      provider: "rules",
      model: "progressive-requirements-v1",
      generationSource: "rules",
      mapState: "unavailable",
      replyMarkdown: question.prompt,
    };
  }
  if (missingFields.length > 0) {
    const field = missingFields[0];
    return {
      version: "agent-turn.v2",
      kind: "clarification",
      planningState: state,
      question: questionFor(field),
      sourceAudit: [],
      provider: "rules",
      model: "progressive-requirements-v1",
      generationSource: "rules",
      mapState: "unavailable",
      replyMarkdown: questionFor(field).prompt,
    };
  }
  return {
    version: "agent-turn.v2",
    kind: "confirmation",
    planningState: state,
    sourceAudit: [],
    provider: "rules",
    model: "progressive-requirements-v1",
    generationSource: "rules",
    mapState: "unavailable",
    replyMarkdown: buildConfirmationMarkdown(state),
  };
};

export const hasConfirmedPlanningRequirements = (state: PlanningState) =>
  state.confirmed && isCompleteDateRange(state) && getMissingPlanningFields(state).length === 0;
