export const detailedGuideSchemaInstruction = `只输出一个 JSON 对象，不要 Markdown。必须严格使用以下结构并保留所有字段：
{
  "schemaVersion": "detailed-guide.v1",
  "overview": "基于已确认条件与证据的攻略概览",
  "confirmedInputs": {
    "destination": "string",
    "startDate": "YYYY-MM-DD",
    "endDate": "YYYY-MM-DD",
    "partySize": "string",
    "origin": "string",
    "transportMode": "string",
    "budgetLevel": "string",
    "preferences": ["string"]
  },
  "reservationChecklist": ["string"],
  "days": [{
    "date": "YYYY-MM-DD",
    "title": "string",
    "weather": {
      "date": "YYYY-MM-DD",
      "status": "available | forecast-unavailable | error",
      "description": "string",
      "advice": "string",
      "source": "amap | unavailable"
    },
    "segments": [{
      "startTime": "HH:mm",
      "title": "string",
      "placeName": "allowedPlaceNames 中的地点；没有地点时省略",
      "description": "string",
      "evidenceIds": ["guideInput.evidence 中存在的 id"]
    }]
  }],
  "diningAreaAdvice": ["string"],
  "budgetBreakdown": [{"label": "string", "amountText": "string", "evidenceIds": ["string"]}],
  "alternatives": ["string"],
  "pitfalls": ["string"],
  "map": {
    "state": "live | estimated | unavailable",
    "note": "string",
    "routes": []
  },
  "sourceAudit": [{
    "id": "string",
    "label": "string",
    "source": "string",
    "status": "ready | fallback | missing-config | error",
    "detail": "string"
  }],
  "generatedAt": "ISO-8601 string"
}
days 必须覆盖 confirmedInputs.startDate 到 endDate。天气、路线、sourceAudit 和 confirmedInputs 必须从 guideInput 原样继承可核验事实；不得编造天气、票价、营业时间、商户或白名单外地点。map.routes 只能复制 guideInput.routes 中的完整对象；没有路线时返回空数组。
精确开放时间、预约要求和金额只能原样复制 guideInput.verifiedFacts 中已核验的事实；guideInput.verifiedFacts 为空或未覆盖某类事实时，不要在 overview、reservationChecklist、segments、pitfalls 或 budgetBreakdown 中写具体时间、金额或预约结论，统一使用“预约和开放安排请在出发前通过官方渠道再次确认”“具体费用请在出发前通过官方渠道确认”这类安全表述。`;

type JsonObject = Record<string, unknown>;

const objectValue = (value: unknown): JsonObject => value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : {};
const arrayValue = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const stringValue = (value: unknown, fallback = "未确认") => typeof value === "string" && value.trim() ? value.trim() : fallback;

export const normalizeDetailedGuide = (modelOutput: JsonObject, guideInputValue: unknown) => {
  const guideInput = objectValue(guideInputValue);
  const state = objectValue(guideInput.state);
  const evidenceIds = new Set(arrayValue(guideInput.evidence).map((item) => stringValue(objectValue(item).id, "")).filter(Boolean));
  const weatherByDate = arrayValue(guideInput.weatherByDate).map(objectValue);
  const routes = arrayValue(guideInput.routes);
  const mapState = guideInput.mapState === "live" || guideInput.mapState === "estimated" ? guideInput.mapState : "unavailable";
  const filterEvidenceIds = (value: unknown) => arrayValue(value)
    .filter((id): id is string => typeof id === "string" && evidenceIds.has(id));

  const days = arrayValue(modelOutput.days).map((dayValue) => {
    const day = objectValue(dayValue);
    const date = stringValue(day.date, stringValue(state.startDate, ""));
    const verifiedWeather = weatherByDate.find((item) => item.date === date);
    const weather = verifiedWeather ?? {
      date,
      status: "forecast-unavailable",
      description: "尚无可靠预报",
      advice: "临近出发时再次确认天气。",
      source: "unavailable",
    };
    return {
      ...day,
      date,
      title: stringValue(day.title, `${stringValue(state.destination, "目的地")} 行程`),
      weather,
      segments: arrayValue(day.segments).map((segmentValue) => {
        const segment = objectValue(segmentValue);
        return { ...segment, evidenceIds: filterEvidenceIds(segment.evidenceIds) };
      }),
    };
  });

  return {
    ...modelOutput,
    schemaVersion: "detailed-guide.v1",
    overview: stringValue(modelOutput.overview, `围绕${stringValue(state.destination, "目的地")}的周末攻略。`),
    confirmedInputs: {
      destination: stringValue(state.destination),
      startDate: stringValue(state.startDate, ""),
      endDate: stringValue(state.endDate, stringValue(state.startDate, "")),
      partySize: stringValue(state.partySize),
      origin: stringValue(state.origin),
      transportMode: stringValue(state.transportMode),
      budgetLevel: stringValue(state.budgetLevel),
      preferences: arrayValue(state.preferences).filter((item): item is string => typeof item === "string"),
    },
    reservationChecklist: arrayValue(modelOutput.reservationChecklist).filter((item): item is string => typeof item === "string"),
    days,
    diningAreaAdvice: arrayValue(modelOutput.diningAreaAdvice).filter((item): item is string => typeof item === "string"),
    budgetBreakdown: arrayValue(modelOutput.budgetBreakdown).map((itemValue) => {
      const item = objectValue(itemValue);
      return { ...item, evidenceIds: filterEvidenceIds(item.evidenceIds) };
    }),
    alternatives: arrayValue(modelOutput.alternatives).filter((item): item is string => typeof item === "string"),
    pitfalls: arrayValue(modelOutput.pitfalls).filter((item): item is string => typeof item === "string"),
    map: {
      state: mapState,
      note: stringValue(objectValue(modelOutput.map).note, mapState === "live" ? "高德已返回真实起终点路线。" : "当前没有可核验的完整路线。"),
      routes,
    },
    sourceAudit: arrayValue(guideInput.sourceAudit),
    generatedAt: new Date().toISOString(),
  };
};
