import { useNavigate, useOutletContext } from "react-router-dom";
import { ArrowRight, CheckCircle2, MapPin, Navigation, ShieldCheck } from "lucide-react";
import RouteJourneyStage from "../components/marketing/RouteJourneyStage";
import PlanningComposer from "../components/planning/PlanningComposer";
import AuthForm from "../components/auth/AuthForm";
import { useInViewReveal } from "../hooks/useInViewReveal";
import type { AppContextValue } from "../appContext";

export default function LandingPage() {
  const navigate = useNavigate();
  const context = useOutletContext<AppContextValue>() || {};
  const workflowReveal = useInViewReveal<HTMLElement>();
  const featuresReveal = useInViewReveal<HTMLElement>();
  const trustReveal = useInViewReveal<HTMLElement>();
  const ctaReveal = useInViewReveal<HTMLElement>();

  return (
    <div className="landing-page space-y-20 sm:space-y-28 py-10 sm:py-16 px-4 sm:px-8 max-w-7xl mx-auto">
      {/* 1. Editorial Hero: headline + real planner + account panel */}
      <section className="landing-hero pt-6 sm:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-10 lg:gap-16 items-start">
          <div className="landing-hero-content space-y-6 max-w-3xl">
            <div className="landing-hero-item landing-hero-delay-1">
              <p className="text-xs font-semibold tracking-[0.12em] uppercase text-[var(--qn-muted)]">
                去哪玩 · 周末出行规划 Agent
              </p>
            </div>

            <h1 className="landing-hero-item landing-hero-delay-2 text-[clamp(2.75rem,5.2vw,4.25rem)] font-light tracking-[-0.02em] text-[var(--qn-ink)] leading-[1.08]">
              把一个模糊的周末想法，
              <br />
              变成可执行的真实路线。
            </h1>

            <p className="landing-hero-item landing-hero-delay-3 text-base sm:text-lg text-[var(--qn-body)] max-w-xl leading-relaxed">
              地点、天气、路线和来源都经过核验。告诉 Agent 你的目的地与偏好，它逐步补齐条件后生成一份可以照着走的周末行程。
            </p>

            {/* Real planning composer (parse / search + chips) */}
            <div className="landing-hero-item landing-hero-delay-4 max-w-2xl">
              <PlanningComposer initialMode="search" submitAction="agent" />
            </div>

            {/* Real route path choreography (decorative, reduced-motion aware) */}
            <div className="landing-hero-item landing-hero-delay-5 pt-4">
              <RouteJourneyStage />
            </div>
          </div>

          {/* Right account panel: registration / login entry on first screen */}
          <aside
            className="landing-account-panel bg-[var(--qn-surface)] border border-[var(--qn-line)] rounded-xl p-6 space-y-4 lg:sticky lg:top-24"
            data-testid="landing-account-panel"
          >
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[var(--qn-ink)]">登录后同步你的行程</h2>
              <p className="text-xs text-[var(--qn-muted)]">注册 / 登录后，行程、收藏与足迹跨设备同步</p>
            </div>
            <AuthForm
              cityId={context?.city?.id ?? "beijing"}
              session={context?.session}
              compact
              onAuthChange={() => context?.onAuthChange()}
            />
            <div className="pt-2 border-t border-[var(--qn-line)]">
              <p className="text-xs text-[var(--qn-muted)] mb-2">或先以游客身份体验</p>
              <button
                onClick={() => navigate("/app")}
                className="w-full h-10 rounded-lg border border-[var(--qn-line-strong)] bg-[var(--qn-surface)] hover:bg-[var(--qn-surface-muted)] text-sm font-semibold text-[var(--qn-ink)] transition-colors"
              >
                进入规划控制台
              </button>
            </div>
          </aside>
        </div>
      </section>

      {/* 2. How it works (real agent chain) */}
      <section
        id="workflow"
        ref={workflowReveal.ref}
        data-testid="landing-reveal"
        className={`landing-section landing-reveal space-y-12 ${workflowReveal.isVisible ? "is-visible" : ""}`}
      >
        <div className="text-center space-y-3">
          <h2 className="text-3xl sm:text-4xl font-light tracking-tight text-[var(--qn-ink)]">从一句话到一条可信路线</h2>
          <p className="text-sm sm:text-base text-[var(--qn-body)]">Agent 工作流的每一步都可见、可核验</p>
        </div>

        <div
          className={`landing-workflow grid grid-cols-1 sm:grid-cols-3 gap-4 ${workflowReveal.isVisible ? "is-visible" : ""}`}
          data-testid="landing-workflow"
        >
          {[
            { step: "01", name: "补全条件", desc: "人数、日期、出发地与交通方式逐项确认，不猜测、不编造" },
            { step: "02", name: "检索与核验", desc: "精选地点库、高德 POI、天气与真实路线，逐条标注来源" },
            { step: "03", name: "地图与行程", desc: "输出分时时间轴、交通预算与避坑提示，保存后可逐步执行" },
          ].map((item) => (
            <div key={item.step} className="landing-workflow-card bg-[var(--qn-surface)] rounded-xl p-6 border border-[var(--qn-line)]">
              <div className="text-2xl font-light text-[var(--qn-muted)] mb-4">{item.step}</div>
              <h3 className="text-base font-bold text-[var(--qn-ink)] mb-1">{item.name}</h3>
              <p className="text-xs text-[var(--qn-body)] leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Capabilities */}
      <section
        id="features"
        ref={featuresReveal.ref}
        data-testid="landing-reveal"
        className={`landing-section landing-reveal space-y-12 ${featuresReveal.isVisible ? "is-visible" : ""}`}
      >
        <div className="text-center space-y-3">
          <h2 className="text-3xl sm:text-4xl font-light tracking-tight text-[var(--qn-ink)]">四条完整链路</h2>
          <p className="text-sm sm:text-base text-[var(--qn-body)]">对话规划、地图探索、行程执行与足迹回顾</p>
        </div>

        <div className="landing-capability-grid grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="landing-capability-card bg-[var(--qn-surface)] rounded-xl p-6 border border-[var(--qn-line)] flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-lg bg-[var(--qn-surface-muted)] text-[var(--qn-body)] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[var(--qn-ink)]">多轮对话规划</h3>
              <p className="text-sm text-[var(--qn-body)] leading-relaxed">
                逐步确认人数、日期、出发地与交通，确认后才生成攻略。支持粘贴攻略文字与链接，保留来源与防编造提示。
              </p>
            </div>
            <button onClick={() => navigate("/app")} className="text-sm font-semibold text-[var(--qn-ink)] flex items-center gap-1 hover:gap-2 transition-all">
              <span>立即体验</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="landing-capability-card bg-[var(--qn-surface)] rounded-xl p-6 border border-[var(--qn-line)] flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-lg bg-[var(--qn-surface-muted)] text-[var(--qn-body)] flex items-center justify-center">
                <MapPin className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[var(--qn-ink)]">地图探索与灵感</h3>
              <p className="text-sm text-[var(--qn-body)] leading-relaxed">
                高德地图真实打点与搜索，清晰区分精选复核地点与公开候选。无地图服务时自动降级为可搜索列表。
              </p>
            </div>
            <button onClick={() => navigate("/app/explore")} className="text-sm font-semibold text-[var(--qn-ink)] flex items-center gap-1 hover:gap-2 transition-all">
              <span>打开探索地图</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="landing-capability-card bg-[var(--qn-surface)] rounded-xl p-6 border border-[var(--qn-line)] flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="landing-capability-icon-neutral w-10 h-10 rounded-lg bg-[var(--qn-surface-muted)] text-[var(--qn-body)] flex items-center justify-center">
                <Navigation className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[var(--qn-ink)]">行程逐项执行</h3>
              <p className="text-sm text-[var(--qn-body)] leading-relaxed">
                把攻略保存为行程单，按时间点打勾完成并实时计算进度。整趟完成后一键沉淀旅行足迹。
              </p>
            </div>
            <button onClick={() => navigate("/app/trips")} className="text-sm font-semibold text-[var(--qn-ink)] flex items-center gap-1 hover:gap-2 transition-all">
              <span>查看行程单</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="landing-capability-card bg-[var(--qn-surface)] rounded-xl p-6 border border-[var(--qn-line)] flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-lg bg-[var(--qn-surface-muted)] text-[var(--qn-body)] flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[var(--qn-ink)]">足迹与回顾</h3>
              <p className="text-sm text-[var(--qn-body)] leading-relaxed">
                完成行程后沉淀真实足迹，按日期与地图回顾。游客数据保存在本地，登录后按账号同步到云端。
              </p>
            </div>
            <button onClick={() => navigate("/app/explore?tab=footprint")} className="text-sm font-semibold text-[var(--qn-ink)] flex items-center gap-1 hover:gap-2 transition-all">
              <span>查看旅行足迹</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 4. Trust */}
      <section
        id="trust"
        ref={trustReveal.ref}
        data-testid="landing-reveal"
        className={`landing-trust landing-reveal bg-[var(--qn-surface)] rounded-xl p-8 sm:p-10 border border-[var(--qn-line)] space-y-8 ${trustReveal.isVisible ? "is-visible" : ""}`}
      >
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-bold text-[var(--qn-muted)] uppercase tracking-wider">可信规划与清晰的服务边界</p>
          <h2 className="text-2xl sm:text-3xl font-light tracking-tight text-[var(--qn-ink)]">来源、生成方式与地图状态均可见</h2>
          <p className="text-sm sm:text-base text-[var(--qn-body)]">外部服务异常不会伪装成真实结果</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="landing-trust-card bg-[var(--qn-surface)] rounded-xl p-6 border border-[var(--qn-line)] space-y-2">
            <h4 className="font-bold text-[var(--qn-ink)] text-sm">来源与复核标注</h4>
            <p className="text-xs text-[var(--qn-body)] leading-relaxed">
              每个推荐地点标注来源（精选、高德或 OpenStreetMap）。未复核 POI 明确显示候选状态。
            </p>
          </div>
          <div className="landing-trust-card bg-[var(--qn-surface)] rounded-xl p-6 border border-[var(--qn-line)] space-y-2">
            <h4 className="font-bold text-[var(--qn-ink)] text-sm">规则服务双重兜底</h4>
            <p className="text-xs text-[var(--qn-body)] leading-relaxed">
              外部 API 未配置或超时时，规则引擎明确标注后接管基础规划；无法核验的路线不会作为真实结果呈现。
            </p>
          </div>
          <div className="landing-trust-card bg-[var(--qn-surface)] rounded-xl p-6 border border-[var(--qn-line)] space-y-2">
            <h4 className="font-bold text-[var(--qn-ink)] text-sm">隐私与数据安全</h4>
            <p className="text-xs text-[var(--qn-body)] leading-relaxed">
              私密密钥只配置在服务端 Secret；浏览器只使用可公开配置，设置页不提供密钥输入。
            </p>
          </div>
        </div>
      </section>

      {/* 5. Bottom CTA */}
      <section
        ref={ctaReveal.ref}
        data-testid="landing-reveal"
        className={`landing-bottom-cta landing-reveal text-center bg-[var(--qn-ink)] rounded-xl p-10 sm:p-14 text-[var(--qn-canvas)] space-y-6 ${ctaReveal.isVisible ? "is-visible" : ""}`}
      >
        <h2 className="text-3xl sm:text-4xl font-light tracking-tight">准备好规划你的下一个周末了吗？</h2>
        <p className="text-sm sm:text-base text-[var(--qn-canvas)] opacity-80 max-w-xl mx-auto">
          无需繁琐注册，即可立即开始一次基础行程规划。登录后可开启云端多端同步与行程管理。
        </p>
        <div className="pt-2">
          <button
            onClick={() => navigate("/app")}
            className="px-8 h-12 rounded-lg bg-[var(--qn-canvas)] text-[var(--qn-ink)] text-sm font-bold transition-opacity hover:opacity-90"
          >
            开始规划周末行程
          </button>
        </div>
      </section>
    </div>
  );
}
