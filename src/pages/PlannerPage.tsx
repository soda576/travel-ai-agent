import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, Copy, Link2, Search } from "lucide-react";
import InspirationArticleCard from "../components/cards/InspirationArticleCard";
import InspirationImportPanel from "../components/cards/InspirationImportPanel";
import FeedbackPanel from "../components/feedback/FeedbackPanel";
import RouteMap from "../components/map/RouteMap";
import RouteTimeline from "../components/route/RouteTimeline";
import WeatherAdviceCard from "../components/weather/WeatherAdviceCard";
import { inspirationSearchService } from "../services/inspirationSearchService";
import { recommendationService } from "../services/recommendationService";
import { placeService } from "../services/placeService";
import { weatherService } from "../services/weatherService";
import { aiService } from "../services/aiService";
import { poiSearchService } from "../services/poiSearchService";
import { planSessionService } from "../services/planSessionService";
import { planningIntentService } from "../services/planningIntentService";
import { getThemePreference } from "../theme";
import type { InspirationArticle } from "../types/inspirationSearch";
import type { PlanSourceAudit } from "../types/planSession";
import type { GuidePlan } from "../types/route";
import type { WeatherInfo } from "../types/weather";
import { useAppContext } from "../appContext";
import PageHeader from "../components/ui/PageHeader";
import Panel from "../components/ui/Panel";

export default function PlannerPage() {
  const { city, onWishlist, onVisited } = useAppContext();
  const [searchParams] = useSearchParams();
  const [destination, setDestination] = useState("");
  const [origin, setOrigin] = useState("家");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [companion, setCompanion] = useState("朋友");
  const [budgetLevel, setBudgetLevel] = useState("any");
  const [preferences, setPreferences] = useState<string[]>([]);
  const [missingFields, setMissingFields] = useState<Array<"date" | "companion" | "budgetLevel">>([]);
  const [phase, setPhase] = useState("");
  const [guide, setGuide] = useState<GuidePlan>();
  const [weather, setWeather] = useState<WeatherInfo>();
  const [articles, setArticles] = useState<InspirationArticle[]>([]);
  const [articleError, setArticleError] = useState("");
  const [placeError, setPlaceError] = useState("");
  const [placeSource, setPlaceSource] = useState<"curated" | "amap">("curated");
  const [showImport, setShowImport] = useState(searchParams.get("import") === "1");
  const [sourceAudit, setSourceAudit] = useState<PlanSourceAudit[]>([]);
  const [planSessionId, setPlanSessionId] = useState("");

  useEffect(() => {
    const pendingIntent = planningIntentService.consumePending();
    const placeId = searchParams.get("place");
    const destinationParam = searchParams.get("destination");
    const place = placeId ? placeService.getPlace(placeId) : undefined;
    if (place) setDestination(place.name);
    if (!place && pendingIntent) setDestination(pendingIntent.destinationQuery);
    if (!place && !pendingIntent && destinationParam) setDestination(destinationParam);
    if (pendingIntent?.companion) setCompanion(pendingIntent.companion);
    if (pendingIntent?.budgetLevel) setBudgetLevel(pendingIntent.budgetLevel);
    if (pendingIntent) {
      setPreferences(pendingIntent.preferences);
      setMissingFields(pendingIntent.missingFields);
    }
  }, [searchParams]);

  const generate = async () => {
    const query = destination.trim();
    if (!query) {
      setPlaceError("请先输入一个目的地。");
      return;
    }

    setPlaceError("");
    setPhase("正在核对真实地点");
    try {
      const result = await poiSearchService.search(query, city.id);
      const candidates = [...result.curated, ...result.poiCandidates];
      const normalized = query.replace(/\s+/g, "").toLowerCase();
      const place = candidates.find((item) => item.name.replace(/\s+/g, "").toLowerCase() === normalized)
        ?? candidates.find((item) => item.name.includes(query) || query.includes(item.name))
        ?? candidates[0];

      if (!place) {
        setPlaceError(`没有在精选地点库或高德搜索中找到“${query}”。请检查名称，或先在“我的 → 推荐与地图”配置高德服务。`);
        return;
      }

      setPlaceSource(place.id.startsWith("amap-") ? "amap" : "curated");
      const phases = ["正在规划路线", "正在检查天气", "正在寻找附近顺路点", "正在生成避坑提醒"];
      for (const item of phases) {
        setPhase(item);
        await new Promise((resolve) => setTimeout(resolve, 180));
      }
      const nextGuide = await recommendationService.buildGuide(place, origin, date, { companion, budgetLevel, preferences });
      const nextWeather = await weatherService.getDailyForecast(place.cityId, date);
      const nextSourceAudit: PlanSourceAudit[] = [
        { id: "plan_session", label: "计划会话", source: "localStorage", status: "ready", detail: "生成后保存到本地最近计划；登录并配置 Supabase 后可同步到 plan_sessions。" },
        { id: "user-input", label: "用户输入", source: "user", status: "ready", detail: `${origin || "出发地"} · ${date} · ${query} · ${companion} · ${budgetLevel === "any" ? "预算不限" : budgetLevel}` },
        {
          id: "place-check",
          label: "地点核验",
          source: place.id.startsWith("amap-") ? "amap" : place.id.startsWith("osm-") ? "osm" : "curated",
          status: place.curationStatus === "needsReview" || place.id.startsWith("amap-") ? "fallback" : "ready",
          detail: place.id.startsWith("amap-") ? "来自高德候选，进入正式推荐前仍需人工复核。" : place.id.startsWith("osm-") ? "来自 OSM 候选，需复核营业状态和图片授权。" : "来自北京精选地点库。",
        },
        {
          id: "weather-source",
          label: "天气建议",
          source: nextWeather.source === "amap" ? "weather" : "rules",
          status: nextWeather.source === "amap" ? "ready" : "fallback",
          detail: nextWeather.source === "amap" ? "天气来自高德代理。" : "未配置真实天气服务，使用本地规则建议。",
        },
        {
          id: "route-source",
          label: "路线交通",
          source: nextGuide.transportOptions.some((option) => option.source === "amap") ? "amap" : "rules",
          status: nextGuide.transportOptions.some((option) => option.source === "amap") ? "ready" : "fallback",
          detail: nextGuide.transportOptions.some((option) => option.source === "amap") ? "路线来自高德代理。" : "未配置真实路线服务，使用本地交通估算。",
        },
        {
          id: "guide-source",
          label: "攻略生成",
          source: nextGuide.generationSource === "ai" ? "llm" : "rules",
          status: nextGuide.generationSource === "ai" ? "ready" : "fallback",
          detail: nextGuide.generationSource === "ai" ? "LLM 通过代理返回结构化攻略，并经过地点白名单校验。" : "LLM 未配置或暂时不可用，已使用规则引擎生成时间轴、避坑和备选方案。",
        },
      ];
      setGuide(nextGuide);
      setWeather(nextWeather);
      setSourceAudit(nextSourceAudit);
      setArticles(await inspirationSearchService.search({ query: `${place.name} 北京 攻略`, cityId: place.cityId, placeName: place.name }));
      const savedSession = await planSessionService.savePlanSession({
        id: crypto.randomUUID(),
        cityId: place.cityId,
        destination: place.name,
        origin,
        date,
        companion,
        budgetLevel,
        mode: searchParams.get("import") === "1" ? "parse" : "search",
        theme: getThemePreference(),
        candidatePlaceNames: candidates.map((item) => item.name).slice(0, 8),
        selectedPlaceIds: [place.id],
        summary: place.recommendation,
        weatherAdvice: nextGuide.weatherAdvice,
        budgetText: place.estimatedCostText,
        timeline: nextGuide.timeline,
        transportOptions: nextGuide.transportOptions,
        sourceAudit: nextSourceAudit,
        generatedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        persistence: "local",
        generationSource: nextGuide.generationSource,
        provider: nextGuide.generationSource === "ai" ? "llm-proxy" : "rules",
        mapState: nextGuide.originPoint && nextGuide.destinationPoint && nextGuide.transportOptions.some((option) => option.source === "amap")
          ? "live"
          : nextGuide.originPoint || nextGuide.destinationPoint ? "estimated" : "unavailable",
      });
      setPlanSessionId(savedSession.id);
    } catch (error) {
      setPlaceError(error instanceof Error ? error.message : "地点或路线查询失败，请稍后再试。");
    } finally {
      setPhase("");
    }
  };

  const searchInspiration = async () => {
    if (!guide) return;
    setArticleError("");
    setPhase("正在搜索参考摘要");
    try {
      setArticles(await inspirationSearchService.search({ query: `${guide.place.name} 小红书 攻略 拍照 路线`, cityId: guide.place.cityId, placeName: guide.place.name }));
    } catch (error) {
      setArticleError(error instanceof Error ? error.message : "灵感搜索失败");
      setArticles(await inspirationSearchService.search({ query: guide.place.name, cityId: guide.place.cityId, placeName: guide.place.name }));
    } finally {
      setPhase("");
    }
  };

  const copyGuide = async () => {
    if (!guide) return;
    await navigator.clipboard?.writeText(
      `${guide.place.name}\n${guide.weatherAdvice}\n${guide.timeline.map((item) => `${item.time} ${item.title}`).join("\n")}`,
    );
    setPhase("攻略已复制到剪贴板");
    setTimeout(() => setPhase(""), 1200);
  };

  return (
    <div className="workspace-wide-page">
      <PageHeader
        eyebrow="行程工作台"
        title="生成一条可执行攻略"
        description="核验地点、天气和路线后，得到时间轴、预算与备选方案。服务未配置时会自动使用规则规划。"
      />
      <Panel className="planner-input-panel">
        <div className="planner-input-grid">
          <label>
            <span>目的地</span>
            <input value={destination} onChange={(event) => setDestination(event.target.value)} placeholder="比如 798 艺术区" />
          </label>
          <label>
            <span>出发地</span>
            <input value={origin} onChange={(event) => setOrigin(event.target.value)} />
          </label>
          <label>
            <span>日期</span>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </label>
          <label>
            <span>同行人</span>
            <select value={companion} onChange={(event) => setCompanion(event.target.value)}>
              <option value="一个人">一个人</option>
              <option value="情侣">情侣</option>
              <option value="朋友">朋友</option>
              <option value="家人">家人</option>
              <option value="亲子">亲子</option>
            </select>
          </label>
          <label>
            <span>预算</span>
            <select value={budgetLevel} onChange={(event) => setBudgetLevel(event.target.value)}>
              <option value="any">不限</option>
              <option value="free">免费优先</option>
              <option value="under100">100 元内</option>
              <option value="100to300">100-300 元</option>
              <option value="over300">300 元以上</option>
            </select>
          </label>
        </div>
        <div className="planner-preferences">
          {["轻松", "拍照", "吃喝", "小众", "省钱", "情侣", "朋友", "雨天备用", "避开人多"].map((pref) => (
            <button
              key={pref}
              type="button"
              className={`chip ${preferences.includes(pref) ? "chip-active" : ""}`}
              aria-pressed={preferences.includes(pref)}
              onClick={() => setPreferences((current) => current.includes(pref)
                ? current.filter((item) => item !== pref)
                : [...current, pref])}
            >
              {pref}
            </button>
          ))}
          <span className="chip">{aiService.isConfigured() ? "AI 已接入" : "规则引擎可用"}</span>
        </div>
        {missingFields.length > 0 && (
          <p className="planning-message">以下信息未在问题中说明，已使用默认值，请确认：{missingFields.map((field) => ({ date: "日期", companion: "同行人", budgetLevel: "预算" })[field]).join(" / ")}</p>
        )}
        {placeError && (
          <p className="planner-error">
            <AlertCircle className="mt-0.5 shrink-0 text-[var(--qn-error)]" size={17} />{placeError}
          </p>
        )}
        <div className="planner-input-actions">
          <button onClick={generate} className="editorial-button">
            <Search className="mr-2 inline" size={18} />
            {phase && phase !== "攻略已复制到剪贴板" ? phase : "生成攻略"}
          </button>
          <button onClick={() => setShowImport((value) => !value)} className="editorial-button-secondary inline-flex items-center gap-2">
            <Link2 size={17} />{showImport ? "收起攻略导入" : "导入攻略"}
          </button>
        </div>
      </Panel>

      {showImport && (
        <div className="planner-import">
          <InspirationImportPanel
            onUsePlace={(placeName) => {
              setDestination(placeName);
              setShowImport(false);
            }}
          />
        </div>
      )}

      {guide && weather && (
        <div className="planner-result-layout">
          <div className="space-y-5">
            <section className="editorial-section p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="editorial-kicker">Overview</p>
                  <h2 className="mt-1 text-3xl font-black">{guide.place.name}</h2>
                  <p className="mt-2 max-w-2xl leading-7 text-[var(--qn-muted)]">{guide.place.recommendation}</p>
                  <p className="mt-3 text-xs font-semibold text-[var(--qn-body)]">
                    地点来源：{placeSource === "amap" ? "高德实时搜索候选" : "北京精选地点库"}
                  </p>
                </div>
                <div className="border border-[var(--qn-line-strong)] bg-[var(--qn-surface-muted)] px-4 py-3 text-center">
                  <p className="text-xs text-[var(--qn-muted)]">推荐指数</p>
                  <p className="font-black">{"★".repeat(guide.rating)}{"☆".repeat(5 - guide.rating)}</p>
                </div>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <Mini label="适合人群" value={guide.place.bestFor.join(" / ")} />
                <Mini label="预计时长" value={`${guide.place.estimatedDurationHours} 小时`} />
                <Mini label="预计预算" value={guide.place.estimatedCostText} />
                <Mini label="是否预约" value={guide.place.reservationRequired ? "建议预约" : "不强制"} />
                <Mini label="适合拍照" value={guide.place.tags.includes("拍照") ? "很适合" : "可以顺手拍"} />
                <Mini label="适合情侣" value={guide.place.isDateFriendly ? "适合" : "也适合朋友"} />
              </div>
              <div className="planner-source-audit">
                {sourceAudit.map((item) => (
                  <article key={item.id} className={item.status}>
                    <span>{item.status}</span>
                    <b>{item.label}</b>
                    <p>{item.detail}</p>
                  </article>
                ))}
              </div>
              <div className="mt-4 flex gap-2">
                <button onClick={() => onWishlist(guide.place)} className="border border-[var(--qn-line-strong)] bg-[var(--qn-surface-muted)] px-4 py-2 text-sm font-bold text-[var(--qn-body)]">加入想去</button>
                <button onClick={() => onVisited(guide.place)} className="border border-[var(--qn-line)] bg-[var(--qn-surface)] px-4 py-2 text-sm font-bold">标记去过</button>
                <button onClick={copyGuide} className="border border-[var(--qn-line)] bg-[var(--qn-surface)] px-4 py-2 text-sm font-bold">
                  <Copy className="mr-1 inline" size={15} />复制攻略
                </button>
              </div>
              {phase === "攻略已复制到剪贴板" && <p className="mt-3 text-sm font-bold text-[var(--qn-body)]">{phase}</p>}
            </section>
            <section className="editorial-section p-5">
              <h2 className="mb-4 text-xl font-black">路线时间轴</h2>
              <RouteTimeline items={guide.timeline} />
            </section>
            <section className="editorial-section p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black">参考摘要图卡</h2>
                  <p className="text-sm text-[var(--qn-muted)]">仅展示合规来源的摘要与链接，不保存未授权全文或图片。</p>
                </div>
                <button onClick={searchInspiration} className="border border-[var(--qn-line-strong)] bg-[var(--qn-surface-muted)]0 px-4 py-3 text-sm font-black text-white">
                  搜索对应景点参考摘要
                </button>
              </div>
              {articleError && <p className="mb-3 border-l-4 border-[var(--qn-error)] bg-[var(--qn-surface-muted)] px-4 py-3 text-sm text-[var(--qn-ink)]">{articleError}</p>}
              <div className="grid gap-4 md:grid-cols-2">
                {articles.map((article) => <InspirationArticleCard key={article.id} article={article} />)}
              </div>
            </section>
          </div>
          <aside className="space-y-5">
            <WeatherAdviceCard weather={weather} riskText={guide.alternativePlace ? guide.weatherAdvice : undefined} />
            <section className="editorial-section p-5">
              <h2 className="mb-4 text-xl font-black">真实路线地图</h2>
              <RouteMap guide={guide} />
            </section>
            <section className="editorial-section p-5">
              <h2 className="mb-4 text-xl font-black">交通方案</h2>
              <TransportSummary options={guide.transportOptions} />
              <div className="space-y-3">
                {guide.transportOptions.map((option) => (
                  <div key={option.id} className="border border-[var(--qn-line)] bg-[var(--qn-surface)] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-black">{option.title} · {option.durationMinutes} 分钟</p>
                      <span className={`text-xs font-semibold ${option.source === "amap" ? "text-[var(--qn-body)]" : "text-[var(--qn-muted)]"}`}>
                        {option.source === "amap" ? "高德路线" : "本地估算"}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-[var(--qn-muted)]">
                      {option.distanceMeters ? `${(option.distanceMeters / 1000).toFixed(1)} 公里 · ` : ""}{option.costText} · {option.detail}
                    </p>
                  </div>
                ))}
              </div>
            </section>
            <section className="editorial-section p-5">
              <h2 className="mb-4 text-xl font-black">避坑提醒</h2>
              <ul className="space-y-2 text-sm leading-6 text-[var(--qn-muted)]">
                {guide.pitfalls.map((pitfall) => <li key={pitfall}>• {pitfall}</li>)}
              </ul>
              {guide.secondStop && (
                <Link to={`/places/${guide.secondStop.id}`} className="mt-4 block border-l-4 border-[var(--qn-line-strong)] bg-[var(--qn-surface-muted)] px-4 py-3 font-black">
                  顺路第二站：{guide.secondStop.name}
                </Link>
              )}
            </section>
            <FeedbackPanel targetType="plan_session" targetId={planSessionId || guide.place.id} compact />
          </aside>
        </div>
      )}
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-[var(--qn-line)] bg-[var(--qn-surface)] p-3">
      <p className="text-xs text-[var(--qn-muted)]">{label}</p>
      <p className="mt-1 font-black">{value}</p>
    </div>
  );
}

function TransportSummary({ options }: { options: GuidePlan["transportOptions"] }) {
  const live = options.filter((option) => option.source === "amap");
  if (!live.length) {
    return <p className="mb-4 border border-[var(--qn-line)] bg-[var(--qn-surface-muted)] px-4 py-3 text-sm leading-6 text-[var(--qn-muted)]">当前使用本地交通估算。配置高德 Web 服务后，才能比较真实车程、公共交通与打车费用。</p>;
  }
  const fastest = [...live].sort((a, b) => a.durationMinutes - b.durationMinutes)[0];
  const transit = live.find((option) => option.mode === "subway");
  const taxi = live.find((option) => option.mode === "taxi" || option.mode === "driving");
  const saved = transit && taxi ? transit.durationMinutes - taxi.durationMinutes : 0;
  return (
    <div className="mb-4 border border-[var(--qn-line-strong)] bg-[var(--qn-surface-muted)] px-4 py-3 text-sm leading-6">
      <b>当前最快：{fastest.title}</b>
      <span className="text-[var(--qn-muted)]">，预计 {fastest.durationMinutes} 分钟。{saved > 8 ? `打车相比公共交通约节省 ${saved} 分钟。` : "公共交通与打车时间接近，可按人数和预算选择。"}</span>
    </div>
  );
}
