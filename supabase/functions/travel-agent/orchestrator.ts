import type { ProgressiveResult, PlanningState, TravelAgentInput, SourceAudit } from "./contracts.ts";
import { emptyPlanningState } from "./contracts.ts";
import { getMissingFields, mergeRequirementState } from "./requirement-agent.ts";
import { confirmationMarkdown, questionForField } from "./clarification-agent.ts";
import type { ResearchResult } from "./research-agent.ts";
import type { PlaceVerificationResult } from "./place-verification-agent.ts";
import type { WeatherRouteResult } from "./weather-route-agent.ts";
import { writeDetailedGuide, writeGuideWithOptionalLlm, type OptionalLlmWriter } from "./guide-writer-agent.ts";
import type { GuideWriterInput } from "./guide-schema.ts";
import { verifyDetailedGuide } from "./guide-verifier-agent.ts";
import { buildVerifiedFacts } from "./verified-facts.ts";

const nowIso = () => new Date().toISOString();

const mergeSourceAudit = (...groups: SourceAudit[][]): SourceAudit[] => {
  const byId = new Map<string, SourceAudit>();
  for (const group of groups) {
    for (const item of group) byId.set(item.id, item);
  }
  return [...byId.values()];
};

const finalReplyMarkdown = (destination: string, guide: { timeline?: Array<{ time: string; title: string; description: string }>; generationSource: "ai" | "rules"; provider: string; model: string; mapState: "live" | "estimated" | "unavailable" }) => {
  const lines = [
    `### ${destination} 周末出行方案`,
    guide.generationSource === "ai"
      ? `已根据 ${guide.provider}/${guide.model} 返回的结构化攻略完成来源核验。`
      : "这是规则引擎生成的可执行起步方案，未把未经核验的精确事实写入攻略。",
    ...(guide.timeline ?? []).map((item) => `- **${item.time}** ${item.title}：${item.description}`),
    `生成来源：${guide.generationSource === "ai" ? `${guide.provider}/${guide.model}` : "规则引擎（rules）"}；地图状态：${guide.mapState === "live" ? "高德实时路线" : guide.mapState === "estimated" ? "部分定位可核验" : "暂无可核验路线"}。`,
  ];
  return lines.join("\n\n");
};

const ruleGuide = (state: PlanningState, cityId: string): ProgressiveResult => {
  const generatedAt = nowIso();
  const sourceAudit = [
    { id: "source-user-destination", label: state.destination ?? "目的地", source: "user", status: "ready" as const, detail: "来自用户最终确认的目的地。" },
    { id: "source-weather-unavailable", label: "日期天气", source: "weather", status: "fallback" as const, detail: "当前没有对应日期可靠预报，不用当前天气冒充未来天气。" },
    { id: "source-route-unavailable", label: "路线", source: "rules", status: "fallback" as const, detail: "未取得可核验路线，未把估算坐标发送给高德。" },
  ];
  const destination = state.destination ?? "用户目的地";
  const planSession = {
    id: `ps-${crypto.randomUUID()}`,
    cityId,
    destination,
    origin: state.origin ?? "",
    date: state.startDate ?? "",
    endDate: state.endDate ?? state.startDate ?? "",
    companion: state.partySize ?? "",
    budgetLevel: state.budgetLevel ?? "unlimited",
    mode: "manual",
    theme: state.preferences.join("、") || "周末探索",
    candidatePlaceNames: [destination],
    selectedPlaceIds: state.destinationCandidateId ? [state.destinationCandidateId] : [],
    summary: `规则引擎保留${destination}作为目标；具体天气、预约、金额与路线以核验来源为准。`,
    weatherAdvice: "尚无该日期的可靠预报，不用当前天气冒充未来天气。",
    budgetText: "按已确认预算控制，具体金额待来源核验。",
    timeline: [
      { time: "09:30", title: `前往 ${destination}`, description: "先确认官方开放与预约信息，再开始游览。", icon: "map-pin" },
      { time: "12:30", title: "午餐与休息", description: "只提供目的地区域建议，不编造未核验商户。", icon: "utensils" },
      { time: "14:30", title: "根据天气灵活调整", description: "天气不适合户外时，选择已核验的室内备选。", icon: "cloud-sun" },
    ],
    transportOptions: [],
    sourceAudit,
    generatedAt,
    updatedAt: generatedAt,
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
    evidence: [],
    sourceAudit,
    provider: "rules",
    model: "deterministic-progressive-v1",
    generationSource: "rules",
    mapState: "unavailable",
    suggestedTitle: destination,
    replyMarkdown: `### ${destination} 周末出行方案\n\n这是规则引擎生成的可执行起步方案。天气、预约、路线和金额均未用未经核验的信息补齐。\n\n${planSession.timeline.map((item) => `- **${item.time}** ${item.title}：${item.description}`).join("\n")}\n\n生成来源：规则引擎（rules）；地图状态：暂无可核验路线。`,
  };
};

export const orchestrateProgressiveTurn = (input: TravelAgentInput): ProgressiveResult => {
  const action = input.action ?? { type: "message" as const, text: typeof input.text === "string" ? input.text : "" };
  const current = input.planningState ?? emptyPlanningState();
  const state = mergeRequirementState(current, action, typeof input.text === "string" ? input.text : "");
  const missingFields = getMissingFields(state);
  const normalized = { ...state, missingFields, confirmed: false };
  const common = {
    sourceAudit: [],
    provider: "rules",
    model: "progressive-requirements-v1",
    generationSource: "rules" as const,
    mapState: "unavailable" as const,
  };
  if (action.type === "confirm" && missingFields.length === 0) return ruleGuide(normalized, typeof input.cityId === "string" ? input.cityId : "beijing");
  if (action.type === "edit" && (action.field === "budgetLevel" || action.field === "pace" || action.field === "preferences")) {
    const question = questionForField(action.field);
    return { version: "agent-turn.v2", kind: "clarification", planningState: normalized, question, replyMarkdown: question.prompt, ...common };
  }
  if (missingFields.length > 0) {
    const question = questionForField(missingFields[0]);
    return { version: "agent-turn.v2", kind: "clarification", planningState: normalized, question, replyMarkdown: question.prompt, ...common };
  }
  return { version: "agent-turn.v2", kind: "confirmation", planningState: normalized, replyMarkdown: confirmationMarkdown(normalized), ...common };
};

export type ProgressiveOrchestratorDependencies = {
  research?: (state: PlanningState) => Promise<ResearchResult>;
  verifyPlace?: (state: PlanningState) => Promise<PlaceVerificationResult>;
  weatherRoute?: (state: PlanningState, destinationPoint?: { lat: number; lng: number; label?: string; source: "amap" | "mock" | "rules" }) => Promise<WeatherRouteResult>;
  writeGuide?: OptionalLlmWriter;
};

export const orchestrateProgressiveTurnWithServices = async (
  input: TravelAgentInput,
  dependencies: ProgressiveOrchestratorDependencies = {},
): Promise<ProgressiveResult> => {
  const result = orchestrateProgressiveTurn(input);
  if (result.kind !== "guide" || !dependencies.research) return result;

  const research = await dependencies.research(result.planningState);
  const researchAudit = research.status === "unavailable"
    ? [{ id: "source-research", label: "攻略检索", source: "inspiration-search", status: "fallback" as const, detail: research.fallbackReason ?? "搜索服务不可用，保留规则攻略。" }]
    : [{ id: "source-research", label: "攻略检索", source: research.providers.join("/") || "inspiration-search", status: research.status === "partial" ? "fallback" as const : "ready" as const, detail: research.status === "partial" ? research.fallbackReason ?? "部分搜索供应商不可用。" : "Evidence Pack 已保留来源链接和检索时间。" }];
  const verified = dependencies.verifyPlace ? await dependencies.verifyPlace(result.planningState) : undefined;
  const routeWeather = dependencies.weatherRoute
    ? await dependencies.weatherRoute(result.planningState, verified?.destinationPoint)
    : undefined;
  // When real weather/route results exist, the rules draft's
  // "source-route-unavailable" / "source-weather-unavailable" entries are
  // superseded by the real provider states below; drop them so the final
  // audit never contradicts itself.
  const baseAudit = routeWeather
    ? result.sourceAudit.filter((item) => !item.id.startsWith("source-route") && !item.id.startsWith("source-weather"))
    : result.sourceAudit;
  let sourceAudit: SourceAudit[] = [...baseAudit, ...researchAudit];
  if (verified) {
    sourceAudit.push({
      id: "source-place-verification",
      label: verified.place?.name ?? result.planningState.destination ?? "目的地",
      source: verified.place?.source ?? "user",
      status: verified.status === "verified" ? "ready" : "fallback",
      detail: verified.status === "verified" ? "已通过地点候选和高德坐标核验。" : verified.reason ?? "地点仍需人工复核。",
    });
  }
  if (routeWeather) {
    const availableWeather = routeWeather.weatherByDate.find((item) => item.status === "available");
    sourceAudit.push({
      id: "source-weather",
      label: "真实出行日期天气",
      source: availableWeather?.source ?? "weather",
      status: availableWeather ? "ready" : "fallback",
      detail: availableWeather ? "按用户确认的日期返回供应商预报。" : routeWeather.fallbackReasons.join("；") || "该日期暂无可靠预报。",
    });
    sourceAudit.push({
      id: "source-route",
      label: "用户所选交通路线",
      source: routeWeather.routes.length ? "amap" : "rules",
      status: routeWeather.routes.length ? "ready" : "fallback",
      detail: routeWeather.routes.length ? "路线来自高德真实起终点和用户选择的交通方式。" : routeWeather.fallbackReasons.join("；") || "未返回可核验路线。",
    });
  }
  const weatherEvidence = routeWeather?.weatherByDate.filter((item) => item.status === "available").map((item) => ({
    id: `weather-${item.date}`,
    provider: "weather" as const,
    sourceType: "weather" as const,
    title: `${item.date} 天气预报`,
    summary: item.description,
    retrievedAt: new Date().toISOString(),
    claims: [item.advice],
    relatedPlaceNames: [result.planningState.destination ?? "用户目的地"],
  })) ?? [];
  const evidence = [...research.evidence, ...weatherEvidence];
  const verifiedFacts = buildVerifiedFacts(research.evidence, verified?.place);
  const writerInput: GuideWriterInput = {
    state: result.planningState,
    allowedPlaceNames: verified?.allowedPlaceNames ?? [result.planningState.destination ?? "用户目的地"],
    evidence,
    weatherByDate: routeWeather?.weatherByDate ?? [],
    routes: routeWeather?.routes ?? [],
    mapState: routeWeather?.mapState ?? result.mapState,
    sourceAudit,
    verifiedFacts,
  };
  const writer = await writeGuideWithOptionalLlm(writerInput, dependencies.writeGuide);
  const writerAudit = { id: "source-guide-writer", label: "攻略写作", source: writer.provider, status: writer.generationSource === "ai" ? "ready" as const : "fallback" as const, detail: writer.generationSource === "ai" ? `${writer.provider}/${writer.model} 返回结构化攻略，已进入确定性校验。` : "使用确定性规则 Writer，未把无证据事实写入攻略。" };
  sourceAudit.push(writerAudit);
  const verifierContext = {
    state: result.planningState,
    allowedPlaceNames: verified?.allowedPlaceNames ?? [result.planningState.destination ?? "用户目的地"],
    evidence,
    verifiedFacts,
  };
  let detailedGuide = { ...writer.guide, sourceAudit };
  let verification = verifyDetailedGuide(detailedGuide, verifierContext);
  if (!verification.ok) {
    const rewritten = { ...writeDetailedGuide(writerInput), sourceAudit };
    detailedGuide = rewritten;
    verification = verifyDetailedGuide(rewritten, verifierContext, 1);
  }
  const nextSession = result.planSession ? {
    ...result.planSession,
    provider: writer.provider,
    model: writer.model,
    generationSource: writer.generationSource,
    ...(verified?.place ? {
      destination: verified.place.name,
      candidatePlaceNames: verified.allowedPlaceNames,
      selectedPlaceIds: [verified.place.id],
    } : {}),
    ...(verified?.destinationPoint ? { destinationPoint: verified.destinationPoint } : {}),
    ...(routeWeather ? {
      transportOptions: routeWeather.routes,
      mapState: routeWeather.mapState,
      weatherAdvice: routeWeather.weatherByDate.length > 0
        ? routeWeather.weatherByDate.map((item) => `${item.date}：${item.advice}`).join(" ")
        : "尚无对应日期天气预报。",
    } : {}),
  } : undefined;

  // The final AI/rules outcome must be the single source of truth for the
  // top-level result, the persisted plan session, the markdown reply, the
  // detailed guide and the source audit. Never append AI state onto a rules
  // draft: rebuild everything from the writer and real route/weather results.
  const finalMapState = routeWeather?.mapState ?? result.mapState;
  const finalSourceAudit = mergeSourceAudit(sourceAudit);
  const finalTimeline = detailedGuide.days.flatMap((day) =>
    day.segments.map((segment) => ({
      time: segment.startTime,
      title: segment.title,
      description: segment.description,
      icon: "map-pin",
    })),
  );
  const finalReplyMarkdownValue = finalReplyMarkdown(
    result.planningState.destination ?? "用户目的地",
    {
      timeline: finalTimeline,
      generationSource: writer.generationSource,
      provider: writer.provider,
      model: writer.model,
      mapState: finalMapState,
    },
  );
  const finalPlanSession = nextSession ? {
    ...nextSession,
    timeline: finalTimeline,
    mapState: finalMapState,
    sourceAudit: finalSourceAudit,
  } : nextSession;
  return {
    ...result,
    evidence,
    sourceAudit: finalSourceAudit,
    provider: writer.provider,
    model: writer.model,
    generationSource: writer.generationSource,
    mapState: finalMapState,
    replyMarkdown: finalReplyMarkdownValue,
    detailedGuide: { ...detailedGuide, sourceAudit: finalSourceAudit },
    verification,
    planSession: finalPlanSession,
  };
};
