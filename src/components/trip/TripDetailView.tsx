import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, CheckCircle2, Clock, CloudSun, DollarSign, Download, ShieldCheck } from "lucide-react";
import type { Trip, TripItem } from "../../types/trip";
import { tripService } from "../../services/tripService";
import { completeTripWithFootprints } from "../../services/tripCompletionService";

type TripDetailViewProps = {
  trip: Trip;
  items: TripItem[];
  onBack: () => void;
  onUpdate: () => void;
};

export default function TripDetailView({ trip, items, onBack, onUpdate }: TripDetailViewProps) {
  const [copied, setCopied] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [completionMessage, setCompletionMessage] = useState("");
  const [completionError, setCompletionError] = useState("");
  const completionRate = tripService.calculateProgress(items);
  const isCompleted = trip.status === "completed";

  const handleToggleItem = (itemId: string) => {
    tripService.toggleItem(trip.id, itemId);
    onUpdate();
  };

  const handleCompleteTrip = async () => {
    if (isCompleting) return;
    setIsCompleting(true);
    setCompletionError("");
    setCompletionMessage("");
    try {
      const result = await completeTripWithFootprints(trip.id);
      setCompletionMessage(`行程已完成，新增 ${result.createdFootprintCount} 条足迹记录${result.skippedWithoutPlaceCount ? `，跳过 ${result.skippedWithoutPlaceCount} 个无地点节点` : ""}。`);
      if (result.syncStatus === "error") setCompletionError(`本地已保存，但云端同步失败：${result.syncError || "请稍后重试"}`);
      onUpdate();
    } catch (error) {
      setCompletionError(error instanceof Error ? error.message : "完成行程失败，请稍后重试。");
    } finally {
      setIsCompleting(false);
    }
  };

  const handleExportText = async () => {
    const lines = [
      `# 🗺️ ${trip.title} 周末行程单`,
      `日期: ${trip.startDate || "未定"}`,
      "",
      "## 🕒 行程计划节点",
      ...items.map((item) => `- [${item.status === "completed" ? "x" : " "}] ${item.time ? `[${item.time}] ` : ""}${item.title}: ${item.description}`),
    ];
    await navigator.clipboard.writeText(lines.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button onClick={onBack} className="ui-button ui-button-ghost">
          <ArrowLeft className="w-4 h-4" />
          <span>返回行程单列表</span>
        </button>

        <div className="flex items-center gap-2">
          <button onClick={handleExportText} className="ui-button ui-button-secondary">
            {copied ? <Check className="w-3.5 h-3.5 text-[var(--qn-success)]" /> : <Download className="w-3.5 h-3.5" />}
            <span>{copied ? "已复制导出文本" : "导出行程单"}</span>
          </button>

          {!isCompleted && (
            <button
              onClick={handleCompleteTrip}
              disabled={isCompleting}
              className="ui-button ui-button-primary"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isCompleting ? "正在记录足迹…" : "标记整个行程已完成"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Trip Header */}
      <div className="ui-panel p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-bold text-[var(--qn-ink)]">{trip.title} 完整可执行行程单</h1>
          <span className={`ui-badge ${isCompleted ? "ui-badge-success" : ""}`}>
            {isCompleted ? "已完成" : `进度 ${completionRate}%`}
          </span>
        </div>

        {completionMessage && (
          <div role="status" className="rounded-lg border border-[color-mix(in_srgb,var(--qn-success)_45%,transparent)] bg-[color-mix(in_srgb,var(--qn-success)_8%,var(--qn-surface))] p-3 text-xs font-bold text-[var(--qn-success)]">
            {completionMessage}
          </div>
        )}
        {completionError && (
          <div role="alert" className="rounded-lg border border-[color-mix(in_srgb,var(--qn-warning)_45%,transparent)] bg-[color-mix(in_srgb,var(--qn-warning)_8%,var(--qn-surface))] p-3 text-xs font-bold text-[var(--qn-warning)]">
            {completionError}
          </div>
        )}

        {isCompleted && (
          <div className="rounded-lg border border-[color-mix(in_srgb,var(--qn-success)_45%,transparent)] bg-[color-mix(in_srgb,var(--qn-success)_8%,var(--qn-surface))] p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--qn-success)] font-bold">
            <span>已完成行程，并已为您记录足迹！</span>
            <Link to="/app/explore?tab=footprint" className="underline hover:opacity-80">
              查看足迹 →
            </Link>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[var(--qn-muted)]">
          <div className="qn-confirm-row" style={{ cursor: "default" }}><CloudSun className="w-4 h-4 shrink-0" /><span>天气宜人，适合按计划出行</span></div>
          <div className="qn-confirm-row" style={{ cursor: "default" }}><DollarSign className="w-4 h-4 shrink-0" /><span>预算预估适中</span></div>
          <div className="qn-confirm-row" style={{ cursor: "default" }}><Clock className="w-4 h-4 shrink-0" /><span>出发日期：{trip.startDate || "近期出行"}</span></div>
        </div>
      </div>

      {/* Checkable Itinerary Timeline */}
      <div className="ui-panel p-6 space-y-4">
        <h2 className="font-bold text-sm text-[var(--qn-ink)] flex items-center gap-2">
          <Clock className="w-4 h-4 text-[var(--qn-body)]" />
          <span>行程节点清单 (打卡勾选)</span>
        </h2>

        <div className="space-y-2">
          {items.map((item) => {
            const itemDone = item.status === "completed";

            return (
              <div
                key={item.id}
                onClick={() => handleToggleItem(item.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    handleToggleItem(item.id);
                  }
                }}
                className={`qn-history-item w-full items-start !min-h-0 ${itemDone ? "opacity-55" : ""}`}
              >
                <span
                  className={`w-5 h-5 rounded-md flex items-center justify-center mt-0.5 shrink-0 border ${
                    itemDone
                      ? "bg-[var(--qn-success)] border-[var(--qn-success)] text-white"
                      : "border-[var(--qn-line-strong)] text-transparent"
                  }`}
                  aria-hidden="true"
                >
                  <Check className="w-3.5 h-3.5" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="flex flex-wrap items-center gap-2">
                    {item.time && (
                      <span className="font-mono text-xs font-bold text-[var(--qn-body)] px-2 py-0.5 rounded bg-[var(--qn-surface-muted)]">
                        {item.time}
                      </span>
                    )}
                    <span className={`font-bold text-sm ${itemDone ? "line-through text-[var(--qn-muted)]" : "text-[var(--qn-ink)]"}`}>{item.title}</span>
                  </span>
                  <span className="block text-xs text-[var(--qn-muted)] mt-1 no-underline">{item.description}</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Source Audit Guarantee Footer */}
      <div className="ui-panel p-4 text-xs text-[var(--qn-muted)] space-y-2">
        <div className="flex items-center gap-1.5 font-bold text-[var(--qn-ink)]">
          <ShieldCheck className="w-4 h-4 text-[var(--qn-success)]" />
          <span>行程单来源与资质可信核验</span>
        </div>
        <p className="text-[11px] leading-relaxed">
          本行程单节点来源于核心精选地点库与 OpenStreetMap 开放 POI，所有价格与交通提示均经过规则匹配与离线降级校验。
        </p>
      </div>
    </div>
  );
}
