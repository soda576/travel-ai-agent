import { useState } from "react";
import { AlertCircle, Bot, CheckCircle2, ChevronDown, ChevronRight, FileText, RefreshCw, ShieldCheck, Wrench, BookmarkPlus } from "lucide-react";
import type { AgentRunEvent, AgentRunPhase, AgentRunStage } from "../../types/agent";

type AgentRunTraceProps = {
  events: AgentRunEvent[];
  phase?: AgentRunPhase;
  error?: string;
};

const stageIcons: Record<AgentRunStage, typeof Bot> = {
  understanding: Bot,
  planning: FileText,
  tool: Wrench,
  verifying: ShieldCheck,
  composing: FileText,
  saving: BookmarkPlus,
};

export default function AgentRunTrace({ events, phase, error }: AgentRunTraceProps) {
  const [collapsed, setCollapsed] = useState(false);
  if (events.length === 0) return null;

  const runningCount = events.filter((event) => event.status === "running").length;
  const isFailed = phase === "failed" || phase === "interrupted";
  const statusText = isFailed ? "生成中断" : runningCount ? "正在生成" : phase === "succeeded" ? "已完成" : "已提交";
  const statusClass = isFailed ? "qn-run-trace-status-error" : runningCount ? "qn-run-trace-status-active" : phase === "succeeded" ? "qn-run-trace-status-done" : "";

  return (
    <div className="qn-run-trace" role="status" aria-live="polite">
      <button
        type="button"
        onClick={() => setCollapsed((current) => !current)}
        className="qn-run-trace-header"
        aria-expanded={!collapsed}
      >
        <span className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-[var(--qn-body)]" />
          <span>攻略生成进度</span>
        </span>
        <span className="flex items-center gap-2">
          <span className={`qn-run-trace-status ${statusClass}`}>{statusText}</span>
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {!collapsed && (
        <div className="qn-run-trace-body">
          {error && <p className="rounded-lg border border-[color-mix(in_srgb,var(--qn-warning)_45%,transparent)] bg-[color-mix(in_srgb,var(--qn-warning)_8%,var(--qn-surface))] px-3 py-2 text-[11px] leading-relaxed text-[var(--qn-warning)]">{error}</p>}

          {events.map((event) => {
            const Icon = stageIcons[event.stage] || Bot;
            const isRunning = event.status === "running";
            const isFallback = event.status === "fallback";
            const isError = event.status === "error";

            return (
              <div key={event.id} className="qn-run-event">
                <span className="qn-run-event-icon">
                  {isRunning ? (
                    <RefreshCw className="w-3.5 h-3.5 text-[var(--qn-focus)] animate-spin" />
                  ) : isError ? (
                    <AlertCircle className="w-3.5 h-3.5 text-[var(--qn-error)]" />
                  ) : isFallback ? (
                    <AlertCircle className="w-3.5 h-3.5 text-[var(--qn-warning)]" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--qn-success)]" />
                  )}
                </span>
                <span className="flex items-center gap-1.5 min-w-0 flex-1">
                  <Icon className="w-3.5 h-3.5 text-[var(--qn-body)] shrink-0" />
                  <span className="font-bold text-[var(--qn-ink)] truncate">{event.label}</span>
                  {event.toolName && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--qn-surface-muted)] font-mono text-[var(--qn-muted)] shrink-0">
                      {event.toolName}
                    </span>
                  )}
                  {event.detail && <span className="text-[var(--qn-muted)] text-[11px] truncate">{event.detail}</span>}
                </span>
                {event.source && <span className="qn-run-event-source">{event.source}</span>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
