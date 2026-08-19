import type { AgentRequest, AgentResult, AgentRunEvent, AgentRuntime } from "../types/agent";
import type { PlanSession, PlanSourceAudit } from "../types/planSession";
import { agentTools } from "./agentTools";
import { mapService } from "./mapService";
import { placeService } from "./placeService";
import { runProgressivePlanningTurn } from "./progressivePlanningService";

const throwIfAborted = (signal?: AbortSignal) => {
  if (!signal?.aborted) return;
  const error = new Error("User cancelled agent execution");
  error.name = "AbortError";
  throw error;
};

const extractExplicitOrigin = (text: string): string | undefined => {
  const match = text.match(/(?:出发地|从)\s*[：:]?\s*([^，,。；;\s]{2,30})(?:出发|到|去)?/);
  return match?.[1]?.trim() || undefined;
};

export class DeterministicPlanExecuteRuntime implements AgentRuntime {
  async run(request: AgentRequest, emit: (event: AgentRunEvent) => void, signal?: AbortSignal): Promise<AgentResult> {
    const runId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    let seq = 1;

    const emitEvent = (
      stage: AgentRunEvent["stage"],
      label: string,
      detail?: string,
      toolName?: string,
      source?: string,
      status: AgentRunEvent["status"] = "ready",
    ) => {
      const now = new Date().toISOString();
      emit({
        id: `evt-${runId}-${seq}`,
        runId,
        sequence: seq++,
        stage,
        label,
        detail,
        toolName,
        source: source || "rules",
        status,
        startedAt: now,
        completedAt: now,
      });
    };

    // Requests carrying an explicit action use the progressive v2 contract.
    // Omitted actions are retained as the legacy one-shot path during migration.
    if (request.action) {
      emitEvent("understanding", "理解需求", "合并本轮输入与已确认的结构化条件", undefined, "rules");
      throwIfAborted(signal);
      const result = runProgressivePlanningTurn(request);
      if (result.kind === "clarification") {
        emitEvent("planning", "等待补充条件", result.question.prompt, undefined, "rules");
      } else if (result.kind === "confirmation") {
        emitEvent("planning", "条件已收集", "已生成确认卡；点击确认前不会检索或生成攻略。", undefined, "rules");
      } else {
        emitEvent("planning", "开始执行已确认规划", "仅在用户确认后进入检索与核验阶段。", undefined, "rules");
        emitEvent("tool", "检索地点、天气与路线", "规则降级会明确显示不可用来源，不伪造外部事实。", "progressive-tools", "rules", "fallback");
        emitEvent("verifying", "核验攻略边界", "仅使用已确认条件和可核验来源。", "deterministic-verifier", "rules");
        emitEvent("composing", "生成结构化攻略", "当前使用规则引擎，等待真实服务配置时可升级。", "deterministic-writer", "rules", "fallback");
      }
      throwIfAborted(signal);
      return result;
    }

    // Stage 1: Understanding
    emitEvent("understanding", "理解需求", `分析意图与城市 [${request.cityId}]：${request.text}`, undefined, "rules");

    throwIfAborted(signal);
    const intent = await agentTools.resolveIntent(request.text, request.cityId);
    throwIfAborted(signal);

    // Stage 2: Planning
    emitEvent("planning", "制订计划", `确定探索目的地: ${intent.destinationQuery}`, undefined, "rules");

    // Stage 3: Tool Execution (POI search & Weather)
    emitEvent("tool", "检索地点与天气", `查询 [${intent.destinationQuery}] POI 与天气数据`, "searchPlaces & getWeather", "curated/osm/weather");
    const [places, weatherInfo] = await Promise.all([
      agentTools.searchPlaces(intent.destinationQuery, request.cityId).catch(() => []),
      agentTools.getWeather(request.cityId).catch(() => undefined),
    ]);
    throwIfAborted(signal);

    // Stage 4: Verifying
    emitEvent("verifying", "核验来源与价格", `找到 ${places.length} 个候选，正在进行精选与 OSM 资格核验`, undefined, "placeService");

    const curatedPlaces = places.filter((p) => p.curationStatus === "curated");
    const candidates = curatedPlaces.length > 0 ? curatedPlaces : places;

    const sourceAudit: PlanSourceAudit[] = candidates.slice(0, 5).map((p) => ({
      id: `sa-${p.id}`,
      label: p.name,
      source: p.curationStatus === "curated" ? "curated" : p.id.startsWith("amap-") ? "amap" : "osm",
      status: p.curationStatus === "curated" ? "ready" : "fallback",
      detail: p.curationStatus === "curated"
        ? "人工复核精选地点"
        : p.id.startsWith("amap-") ? "来自高德 POI 候选，仍需人工复核" : "OpenStreetMap 开放候选",
    }));

    if (sourceAudit.length === 0) {
      sourceAudit.push({
        id: "sa-user-destination",
        label: intent.destinationQuery,
        source: "user",
        status: "fallback",
        detail: "未找到可核验地点，保留用户原始目的地，不替换为其他地点。",
      });
    }

    // Stage 5: Composing
    emitEvent("composing", "生成结构化攻略", `生成 ${intent.destinationQuery} 的路线规划与避坑提醒`, "buildGuide", "rules");

    const targetPlace = candidates[0];
    const secondStop = targetPlace?.nearbyPlaceIds?.[0]
      ? placeService.getPlace(targetPlace.nearbyPlaceIds[0])
      : undefined;

    const weatherAdviceText = weatherInfo?.description
      ? `预计天气：${weatherInfo.description}，${weatherInfo.advice}`
      : "未取得实时天气，出发前请在地图或天气服务中再次确认。";

    const budgetText = targetPlace
      ? `预计花费 ${targetPlace.estimatedCostText}`
      : "预算待地点核验后确认，不输出未核验金额";

    const explicitOrigin = extractExplicitOrigin(request.text);
    const [originPoint, destinationPoint] = explicitOrigin && targetPlace
      ? await Promise.all([
          mapService.geocode(explicitOrigin, request.cityId),
          mapService.geocode(targetPlace.address, request.cityId),
        ])
      : [undefined, undefined];
    throwIfAborted(signal);
    const transportOptions = originPoint && destinationPoint
      ? [
          ...(await mapService.getTransitRoute(originPoint, destinationPoint, request.cityId)),
          ...(await mapService.getDrivingRoute(originPoint, destinationPoint, request.cityId)),
          ...(await mapService.getWalkingRoute(originPoint, destinationPoint, request.cityId)),
        ]
      : [];
    throwIfAborted(signal);
    const mapState = originPoint && destinationPoint && transportOptions.some((option) => option.source === "amap")
      ? "live"
      : originPoint || destinationPoint || transportOptions.length > 0 ? "estimated" : "unavailable";

    const timeline = [
      {
        time: "09:30",
        title: `前往${targetPlace?.name || intent.destinationQuery}`,
        description: targetPlace?.reservationRequired ? "需提前预约门票，预留半小时缓冲" : "建议打车或选择地铁快速到达",
        icon: "map-pin",
      },
      {
        time: "10:15",
        title: `游览 ${targetPlace?.name || intent.destinationQuery}`,
        description: targetPlace?.recommendation || "探索核心亮点与打卡区域",
        icon: "sparkles",
      },
      {
        time: "12:30",
        title: "午餐休整",
        description: targetPlace ? `在 ${targetPlace.district} 周边享用当地特色美食` : "选附近安静餐厅用餐",
        icon: "utensils",
      },
      {
        time: "14:30",
        title: secondStop ? `顺路第二站：${secondStop.name}` : "自由漫步 / 咖啡补能",
        description: secondStop ? secondStop.recommendation : "在附近选一家独立咖啡馆休息聊天",
        icon: "coffee",
      },
    ];

    const pitfalls = [
      targetPlace?.reservationRequired ? `⚠️ ${targetPlace.name} 需提前在官方渠道预约` : "⚠️ 热门景点建议早间错峰到达",
      targetPlace?.indoorOutdoor === "outdoor" ? "⚠️ 户外活动建议携带防晒霜或防雨用具" : "⚠️ 室内展馆建议带件薄外套防冷气",
      "⚠️ 建议提前下载地图并关注营业时间变化",
    ];

    const companionText = (intent as any).companion || "大众";
    const budgetLevelText = (intent as any).budgetLevel || "medium";

    const nowIso = new Date().toISOString();
    const planSession: PlanSession = {
      id: `ps-${Date.now()}`,
      cityId: request.cityId,
      destination: intent.destinationQuery,
      origin: "市内中心",
      date: new Date().toISOString().slice(0, 10),
      companion: companionText,
      budgetLevel: budgetLevelText,
      mode: "parse",
      theme: "周末探索",
      candidatePlaceNames: candidates.map((p) => p.name),
      selectedPlaceIds: targetPlace ? [targetPlace.id] : [],
      summary: targetPlace ? `${targetPlace.name}周末探索攻略` : `关于 [${intent.destinationQuery}] 的体验建议`,
      weatherAdvice: weatherAdviceText,
      budgetText,
      timeline,
      transportOptions,
      sourceAudit,
      generationSource: "rules",
      provider: "rules",
      model: "deterministic-rules-v1",
      mapState,
      ...(originPoint ? { originPoint } : {}),
      ...(destinationPoint ? { destinationPoint } : {}),
      generatedAt: nowIso,
      updatedAt: nowIso,
      persistence: "local",
    };

    const replyMarkdown = [
      `### 🗺️ ${intent.destinationQuery} 周末出行攻略`,
      "",
      `**天气建议**: ${planSession.weatherAdvice}`,
      `**预算预估**: ${planSession.budgetText}`,
      "",
      "#### 🕒 推荐行程时间轴",
      ...planSession.timeline.map((item) => `- **${item.time}** ${item.title} — ${item.description}`),
      "",
      "#### 💡 避坑与温馨提醒",
      ...pitfalls.map((p) => `- ${p}`),
      "",
      "---",
      `📌 *生成来源：规则引擎（rules）；地图状态：${mapState === "live" ? "高德实时路线" : mapState === "estimated" ? "本地估算" : "暂无可核验路线坐标"}。*`,
    ].join("\n");

    return {
      replyMarkdown,
      planSession,
      sourceAudit,
      suggestedTitle: intent.destinationQuery,
      provider: "rules",
      model: "deterministic-rules-v1",
      generationSource: "rules",
      mapState,
    };
  }
}
