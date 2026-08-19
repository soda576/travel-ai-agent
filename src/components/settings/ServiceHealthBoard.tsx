import { useEffect, useState } from "react";
import { Activity, CheckCircle2, Database, MapPin, MessageSquare, ShieldCheck } from "lucide-react";
import { probeServiceHealth, type ServiceHealthSnapshot } from "../../services/serviceHealthProbeService";
import { serviceHealthService } from "../../services/serviceHealthService";
import { useAppContext } from "../../appContext";

type ServiceHealthBoardProps = { authenticated: boolean };

const serviceIcons = { supabase: Database, "amap-web-service": MapPin, "amap-js": MapPin, llm: MessageSquare, osm: ShieldCheck };

const runtimeLabel = (status: string) => ({
  checking: "正在检查",
  reachable: "在线",
  degraded: "降级",
  unreachable: "不可达",
  not_configured: "未配置",
} as Record<string, string>)[status] ?? "正在检查";

export default function ServiceHealthBoard({ authenticated }: ServiceHealthBoardProps) {
  const { session } = useAppContext();
  const [snapshot, setSnapshot] = useState<ServiceHealthSnapshot>();

  useEffect(() => {
    let active = true;
    void probeServiceHealth().then((next) => {
      if (active) {
        setSnapshot({
          ...next,
          supabase: { ...next.supabase, authenticated },
        });
      }
    });
    return () => { active = false; };
  }, [authenticated]);

  const services = serviceHealthService.getServiceStatuses(snapshot);

  return (
    <div className="service-health-board bg-[var(--qn-surface)] rounded-xl p-5 border border-[var(--qn-line)] space-y-4">
      <div className="flex items-center justify-between border-b border-[var(--qn-line)] pb-3">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-[var(--qn-body)]" />
          <h2 className="font-bold text-base text-[var(--qn-ink)]">服务接入与治理状态</h2>
        </div>
        <span className="text-xs text-[var(--qn-muted)]" aria-live="polite">{snapshot ? "实时运行监测" : "正在检查"}</span>
      </div>

      <div className="divide-y divide-[var(--qn-line)]">
        {services.map((svc) => {
          const Icon = serviceIcons[svc.id as keyof typeof serviceIcons] ?? Activity;
          const isReady = svc.status === "reachable";

          return (
            <div
              key={svc.id}
              className="service-health-card py-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 text-[var(--qn-body)] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[var(--qn-ink)]">{svc.label}</p>
                  <p className="text-[11px] text-[var(--qn-muted)] truncate">{svc.capability}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={`ui-badge ${isReady ? "ui-badge-success" : "ui-badge-warning"}`}>
                  {`${svc.configured ? "已配置" : "未配置"} · ${runtimeLabel(svc.status)}`}
                </span>
                <span className="hidden sm:flex items-center gap-1 text-[11px] text-[var(--qn-muted)]">
                  <CheckCircle2 className={`w-3.5 h-3.5 ${isReady ? "text-[var(--qn-success)]" : "text-[var(--qn-warning)]"}`} />
                  <span className="max-w-[220px] truncate">{svc.detail}</span>
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-[11px] leading-relaxed text-[var(--qn-muted)]">
        服务状态来自真实探测：{session ? `当前登录 ${session.user.nickname || "账户"}` : "当前为游客会话"}。密钥只保存在服务端 Secret 中，本页面不展示任何私密配置值。
      </p>
    </div>
  );
}
