import type { AgentTurnAction, BudgetLevel, PlanningField, PlanningPace, PlanningState, PartySize, TransportMode } from "./contracts.ts";
import { emptyPlanningState } from "./contracts.ts";

const date = (year: number, month: number, day: number) => `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
const addDays = (value: string, amount: number) => {
  const current = new Date(`${value}T12:00:00+08:00`);
  current.setDate(current.getDate() + amount);
  return date(current.getFullYear(), current.getMonth() + 1, current.getDate());
};

const parseDates = (input: string) => {
  const matches = [...input.matchAll(/(?:(\d{4})[年\-/])?(\d{1,2})[月\-/](\d{1,2})日?/g)];
  if (matches.length) {
    const currentYear = Number(today().slice(0, 4));
    const values = matches.slice(0, 2).map((match) => date(Number(match[1] ?? currentYear), Number(match[2]), Number(match[3])));
    return { startDate: values[0], endDate: values[1] ?? values[0] };
  }
  if (/今天/.test(input)) return { startDate: today(), endDate: today() };
  if (/明天/.test(input)) {
    const value = addDays(today(), 1);
    return { startDate: value, endDate: value };
  }
  if (/后天/.test(input)) {
    const value = addDays(today(), 2);
    return { startDate: value, endDate: value };
  }
  const weekdayMatch = input.match(/周([一二三四五六日天])/);
  if (weekdayMatch) {
    const target = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 0, 天: 0 }[weekdayMatch[1] as "一" | "二" | "三" | "四" | "五" | "六" | "日" | "天"];
    const current = new Date(`${today()}T12:00:00+08:00`);
    const daysAhead = ((target - current.getDay()) + 7) % 7 || 7;
    const value = addDays(today(), daysAhead);
    return { startDate: value, endDate: value };
  }
  return undefined;
};

const parseParty = (input: string): PartySize | undefined => {
  if (/一个人|独自|单人|1\s*人/.test(input)) return "solo";
  if (/2\s*[至到\-~～]\s*3\s*人|两三个人/.test(input)) return "twoToThree";
  if (/4\s*[至到\-~～]\s*5\s*人|四五个人/.test(input)) return "fourToFive";
  if (/6\s*人以上|六人以上/.test(input)) return "sixPlus";
  if (/三个人|3\s*人/.test(input)) return "twoToThree";
  if (/四个人|五个人|4\s*人|5\s*人/.test(input)) return "fourToFive";
  if (/六个人|七个人|8\s*人/.test(input)) return "sixPlus";
  const match = input.match(/(?:共|人数|同行)\s*(\d{1,2})\s*人/);
  if (!match) return undefined;
  const count = Number(match[1]);
  return count <= 1 ? "solo" : count <= 3 ? "twoToThree" : count <= 5 ? "fourToFive" : "sixPlus";
};

const parseTransport = (input: string): TransportMode | undefined =>
  /公共交通|地铁|公交/.test(input) ? "transit" : /驾车|自驾|开车/.test(input) ? "driving" : /打车|网约车|出租车/.test(input) ? "taxi" : /步行|走路/.test(input) ? "walking" : undefined;

const parseBudget = (input: string): BudgetLevel | undefined => {
  if (/不限预算|预算不限/.test(input)) return "unlimited";
  const amountMatch = input.match(/预算[^0-9]{0,8}(\d{2,5})\s*(?:元|块)?|(\d{2,5})\s*(?:元|块)/);
  const amount = Number(amountMatch?.[1] ?? amountMatch?.[2]);
  if (/100元以内|低预算|省钱/.test(input) || Number.isFinite(amount) && amount < 100) return "under100";
  if (/100\s*(?:到|至|~|-|—)\s*300|三百以内/.test(input) || Number.isFinite(amount) && amount <= 300) return "100to300";
  if (/300\s*(?:到|至|~|-|—)\s*500|五百以内/.test(input) || Number.isFinite(amount) && amount <= 500) return "300to500";
  return undefined;
};

const parsePace = (input: string): PlanningPace | undefined => /轻松|悠闲|不赶/.test(input) ? "relaxed" : /紧凑|特种兵/.test(input) ? "packed" : /均衡|适中/.test(input) ? "balanced" : undefined;

const parseDestination = (input: string) => {
  const normalized = input.trim();
  if (/^(?:继续|接着(?:来)?|返回(?:刚才)?(?:的)?规划|刚才那个|恢复(?:刚才)?规划)[。！!？?]?$/i.test(normalized)) return undefined;
  if (/^(?:改成|调整为|换成|其实)\s*(?:周[一二三四五六日天]|今天|明天|后天|预算|\d+\s*人|从|出发地)/.test(normalized)) return undefined;
  const result = input
    .replace(/^(我想去|想去|帮我规划|去玩)\s*/g, "")
    .replace(/(?:从|出发地)[^，,。；;]+(?:出发)?/g, "")
    .replace(/今天|明天|后天|周末|一个人|独自|单人|\d+\s*人|公共交通|地铁|公交|驾车|自驾|打车|步行|不限预算|\d{2,5}\s*(?:元|块)|轻松|悠闲|紧凑|均衡/g, "")
    .replace(/预算(?:提高到|改为|为|上限)?\s*\d{2,5}\s*(?:元|块)?/g, "")
    .replace(/[，,。；;：:]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return result.length >= 2 ? result.slice(0, 80) : undefined;
};

const parseOrigin = (input: string) => input.match(/(?:出发地|从)\s*[：:]?\s*([^，,。；;]+?)(?:出发|去|$)/)?.[1]?.trim();

export const getMissingFields = (state: PlanningState): PlanningField[] => {
  const missing: PlanningField[] = [];
  if (!state.destination) missing.push("destination");
  if (!state.partySize) missing.push("partySize");
  if (!state.startDate || !state.endDate || state.startDate > state.endDate) missing.push("dateRange");
  if (!state.origin || state.originPoint?.source !== "amap") missing.push("origin");
  if (!state.transportMode) missing.push("transportMode");
  return missing;
};

const applyText = (state: PlanningState, input: string): PlanningState => {
  const next = { ...state, preferences: [...state.preferences], confirmed: false };
  const destination = parseDestination(input);
  const partySize = parseParty(input);
  const dates = parseDates(input);
  const origin = parseOrigin(input);
  const transportMode = parseTransport(input);
  const budgetLevel = parseBudget(input);
  const pace = parsePace(input);
  if (destination) next.destination = destination;
  if (partySize) next.partySize = partySize;
  if (dates) Object.assign(next, dates);
  if (origin) next.origin = origin;
  if (transportMode) next.transportMode = transportMode;
  if (budgetLevel) next.budgetLevel = budgetLevel;
  if (pace) next.pace = pace;
  if (/拍照|吃喝|美食|亲子|室内|户外|小众|避开人多/.test(input)) {
    const preferences = [
      ...(input.includes("拍照") ? ["拍照"] : []),
      ...(input.includes("吃喝") || input.includes("美食") ? ["吃喝"] : []),
      ...(input.includes("亲子") ? ["亲子"] : []),
      ...(input.includes("室内") ? ["室内"] : []),
      ...(input.includes("户外") ? ["户外"] : []),
      ...(input.includes("小众") ? ["小众"] : []),
      ...(input.includes("避开人多") ? ["避开人多"] : []),
    ];
    next.preferences = [...new Set([...next.preferences, ...preferences])];
  }
  return next;
};

const applySelection = (state: PlanningState, field: PlanningField, value: string | string[]) => {
  const next = { ...state, preferences: [...state.preferences], confirmed: false };
  const first = Array.isArray(value) ? value[0] : value;
  if (field === "partySize") next.partySize = first as PartySize;
  if (field === "transportMode") next.transportMode = first as TransportMode;
  if (field === "budgetLevel") next.budgetLevel = first as BudgetLevel;
  if (field === "pace") next.pace = first as PlanningPace;
  if (field === "preferences") next.preferences = Array.isArray(value) ? value : [value];
  if (field === "destination") next.destination = first;
  if (field === "origin") next.origin = first;
  return next;
};

const applyEdit = (state: PlanningState, field: PlanningField) => {
  const next = { ...state, preferences: [...state.preferences], confirmed: false };
  if (field === "partySize") next.partySize = undefined;
  if (field === "dateRange") { next.startDate = undefined; next.endDate = undefined; }
  if (field === "origin") { next.origin = undefined; next.originPoint = undefined; }
  if (field === "transportMode") next.transportMode = undefined;
  if (field === "budgetLevel") next.budgetLevel = undefined;
  if (field === "preferences") next.preferences = [];
  if (field === "pace") next.pace = undefined;
  return next;
};

export const mergeRequirementState = (current: PlanningState | undefined, action: AgentTurnAction, text: string): PlanningState => {
  let state = current ? { ...current, preferences: [...current.preferences] } : emptyPlanningState();
  if (action.type === "message") state = applyText(state, action.text || text);
  if (action.type === "select") state = applySelection(state, action.field, action.value);
  if (action.type === "date-range") state = { ...state, startDate: action.startDate, endDate: action.endDate, confirmed: false };
  if (action.type === "location") state = { ...state, origin: action.label, originPoint: action.point, confirmed: false };
  if (action.type === "edit") state = applyEdit(state, action.field);
  state.missingFields = getMissingFields(state);
  state.revision = (current?.revision ?? 0) + 1;
  return state;
};
