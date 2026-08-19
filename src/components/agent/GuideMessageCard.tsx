import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookmarkPlus, Calendar, CheckCircle2, Clock, CloudSun, DollarSign, MapPin, ShieldCheck } from "lucide-react";
import type { PlanSession } from "../../types/planSession";
import type { EvidenceItem } from "../../types/agent";
import type { DetailedGuide } from "../../types/detailedGuide";
import { tripService } from "../../services/tripService";
import { buildGuideMapModel } from "../../services/guideMapModel";
import RouteMap from "../map/RouteMap";
import SafeMarkdown from "./SafeMarkdown";
import DetailedGuideCard from "./DetailedGuideCard";
import GuideEvidenceList from "./GuideEvidenceList";

type GuideMessageCardProps = {
  content: string;
  planSession?: PlanSession;
  conversationId?: string;
  detailedGuide?: DetailedGuide;
  evidence?: EvidenceItem[];
  onSaved?: () => void;
};

export default function GuideMessageCard({ content, planSession, conversationId, detailedGuide, evidence = [], onSaved }: GuideMessageCardProps) {
  const navigate = useNavigate();
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");

  const handleSaveToTrip = () => {
    if (!planSession) return;
    setSaveError("");
    try {
      const { trip } = tripService.createFromPlan(planSession, conversationId);
      setSaved(true);
      onSaved?.();
      setTimeout(() => {
        navigate(`/app/trips/${trip.id}`);
      }, 300);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "保存行程失败，请稍后重试。");
    }
  };

  const guideMapModel = planSession ? buildGuideMapModel(planSession) : undefined;

  return (
    <div className="space-y-4 text-sm leading-relaxed text-[var(--qn-ink)]">
      {/* Plan Summary Header if planSession exists */}
      {planSession && (
        <div className="qn-agent-message space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-base text-[var(--qn-ink)]">
              {planSession.destination} 周末出行方案
            </h3>

            <button
              onClick={handleSaveToTrip}
              disabled={saved}
              className={`ui-button ${saved ? "ui-button-secondary" : "ui-button-primary"}`}
            >
              {saved ? <CheckCircle2 className="w-4 h-4 text-[var(--qn-success)]" /> : <BookmarkPlus className="w-4 h-4" />}
              <span>{saved ? "已保存至行程单" : "保存到行程单"}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-[var(--qn-muted)]">
            <div className="qn-confirm-row" style={{ cursor: "default" }}><CloudSun className="w-4 h-4 shrink-0" /><span className="truncate">{planSession.weatherAdvice || "天气良好"}</span></div>
            <div className="qn-confirm-row" style={{ cursor: "default" }}><DollarSign className="w-4 h-4 shrink-0" /><span className="truncate">{planSession.budgetText || "预算适中"}</span></div>
            <div className="qn-confirm-row" style={{ cursor: "default" }}><Calendar className="w-4 h-4 shrink-0" /><span className="truncate">{planSession.companion} · {planSession.theme}</span></div>
          </div>
          <div className="qn-guide-meta">
            <span className={`ui-badge ${planSession.generationSource === "ai" ? "ui-badge-info" : "ui-badge-warning"}`}>
              生成来源：{planSession.generationSource === "ai" ? `${planSession.provider || "AI"}${planSession.model ? ` / ${planSession.model}` : ""}` : "规则引擎（rules）"}
            </span>
            <span className="ui-badge">
              地图状态：{planSession.mapState === "live" ? "高德实时路线" : planSession.mapState === "estimated" ? "本地估算" : "暂无可核验路线"}
            </span>
          </div>
          {saveError && <p className="rounded-lg border border-[color-mix(in_srgb,var(--qn-error)_45%,transparent)] bg-[color-mix(in_srgb,var(--qn-error)_8%,var(--qn-surface))] px-3 py-2 text-xs text-[var(--qn-error)]">{saveError}</p>}
        </div>
      )}

      {/* Main Reply Markdown Text / Timeline */}
      <SafeMarkdown content={content} />

      {detailedGuide && <DetailedGuideCard guide={detailedGuide} />}

      {/* Timeline Visual Cards if present */}
      {planSession?.timeline && planSession.timeline.length > 0 && (
        <div className="space-y-2 pt-2">
          <h4 className="font-bold text-xs text-[var(--qn-muted)] flex items-center gap-1.5 uppercase tracking-wider">
            <Clock className="w-4 h-4" />
            <span>行程节点时间轴</span>
          </h4>
          <div className="space-y-2">
            {planSession.timeline.map((item, idx) => (
              <div key={idx} className="flex items-start gap-3 qn-confirm-row" style={{ cursor: "default" }}>
                <span className="px-2 py-1 rounded-md bg-[var(--qn-surface-muted)] font-mono text-xs font-bold shrink-0">
                  {item.time}
                </span>
                <span className="min-w-0">
                  <span className="block font-bold text-[var(--qn-ink)] text-xs">{item.title}</span>
                  <span className="block text-[var(--qn-muted)] text-xs mt-0.5">{item.description}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Embedded Route Map */}
      {guideMapModel && (
        <div className="pt-2">
          <RouteMap model={guideMapModel} />
        </div>
      )}

      {/* Source Audit Footer */}
      {planSession?.sourceAudit && planSession.sourceAudit.length > 0 && (
        <div className="pt-3 border-t border-[var(--qn-line)] text-xs text-[var(--qn-muted)] space-y-1.5">
          <div className="flex items-center gap-1.5 font-bold text-[var(--qn-ink)]">
            <ShieldCheck className="w-4 h-4 text-[var(--qn-success)]" />
            <span>数据来源与可信校验</span>
          </div>
          <div className="qn-guide-source-audit">
            {planSession.sourceAudit.map((audit) => (
              <div key={audit.id} className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--qn-surface-muted)] border border-[var(--qn-line)] text-[11px]">
                <MapPin className="w-3 h-3 text-[var(--qn-muted)]" />
                <span className="font-bold text-[var(--qn-ink)]">{audit.label}</span>
                <span className="text-[var(--qn-muted)]">·</span>
                <span className="text-[var(--qn-body)] font-medium">{audit.source}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {evidence.length > 0 && (
        <div className="space-y-2 border-t border-[var(--qn-line)] pt-3">
          <h4 className="text-xs font-bold text-[var(--qn-ink)]">检索证据与来源链接</h4>
          <GuideEvidenceList evidence={evidence} />
        </div>
      )}
    </div>
  );
}
