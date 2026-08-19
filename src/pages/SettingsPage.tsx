import { useState } from "react";
import { Link } from "react-router-dom";
import { Activity, Heart, MapPinned, MessageSquare, Settings, ShieldCheck, UserRound } from "lucide-react";
import { useAppContext } from "../appContext";
import ThemeSwitch from "../components/settings/ThemeSwitch";
import ServiceHealthBoard from "../components/settings/ServiceHealthBoard";
import CompliancePortal from "../components/settings/CompliancePortal";
import FeedbackPanel from "../components/feedback/FeedbackPanel";
import { feedbackService } from "../services/feedbackService";
import { authService } from "../services/authService";

type SettingsSection = "general" | "account" | "services" | "privacy" | "feedback";

export default function SettingsPage() {
  const { visits, session, onAuthChange } = useAppContext();
  const feedbackCount = feedbackService.getFeedbackItems().length;
  const [section, setSection] = useState<SettingsSection>("general");

  const navItems: Array<{ id: SettingsSection; label: string; icon: typeof Settings }> = [
    { id: "general", label: "通用设置", icon: Settings },
    { id: "account", label: "账户与同步", icon: UserRound },
    { id: "services", label: "服务状态", icon: Activity },
    { id: "privacy", label: "隐私与数据", icon: ShieldCheck },
    { id: "feedback", label: "反馈与纠错", icon: MessageSquare },
  ];

  return (
    <div className="settings-page space-y-6 pb-12">
      <header className="settings-page-header bg-[var(--qn-surface)] p-6 rounded-xl border border-[var(--qn-line)] space-y-1">
        <div className="flex items-center gap-2">
          <Settings className="w-5 h-5 text-[var(--qn-body)]" />
          <h1 className="text-xl font-bold text-[var(--qn-ink)]">设置</h1>
        </div>
        <p className="text-xs text-[var(--qn-muted)]">
          服务接入与合规治理 · 主题、账户同步、服务状态、隐私数据与反馈
        </p>
      </header>

      <div className="settings-layout grid grid-cols-1 md:grid-cols-[220px_minmax(0,1fr)] gap-6 items-start">
        {/* Internal navigation */}
        <nav className="settings-nav ui-panel p-2 md:sticky md:top-24 flex md:flex-col gap-1 overflow-x-auto md:overflow-visible" aria-label="设置导航">
          {navItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSection(item.id)}
                className={`qn-nav-item shrink-0 ${active ? "qn-nav-item-active" : ""}`}
              >
                <item.icon size={15} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Section content */}
        <div className="settings-section space-y-5 min-w-0">
          {section === "general" && (
            <ThemeSwitch />
          )}

          {section === "account" && (
            <div className="ui-panel p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-[var(--qn-surface-muted)] text-[var(--qn-body)] flex items-center justify-center font-bold text-sm shrink-0">
                    {session ? session.user.nickname.slice(0, 1) : <UserRound className="w-5 h-5" />}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-[var(--qn-ink)] truncate">{session?.user.nickname ?? "游客用户"}</p>
                    <p className="text-[11px] text-[var(--qn-muted)]">{session ? `${session.user.email} · 云端同步` : "当前为游客会话 · Supabase 已连接时登录后同步"}</p>
                  </div>
                </div>
                <Link to={session ? "/login" : "/login"} className="ui-button ui-button-secondary">
                  {session ? "账户管理" : "登录 / 注册"}
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="qn-confirm-row" style={{ cursor: "default" }}>
                  <MapPinned className="w-4 h-4" />
                  <span className="ml-auto font-bold">{visits.length}</span>
                  <span>条足迹</span>
                </div>
                <div className="qn-confirm-row" style={{ cursor: "default" }}>
                  <Heart className="w-4 h-4" />
                  <span className="ml-auto font-bold">{feedbackCount}</span>
                  <span>条反馈</span>
                </div>
              </div>
              <p className="text-[11px] text-[var(--qn-muted)]">
                注册登录后，会话、行程单、收藏与足迹会按账号同步到云端；退出登录后本地数据保留在当前浏览器。
              </p>
              {session && (
                <button
                  onClick={() => {
                    void authService.logout().then(() => onAuthChange());
                  }}
                  className="ui-button ui-button-destructive"
                >
                  退出登录
                </button>
              )}
            </div>
          )}

          {section === "services" && (
            <ServiceHealthBoard authenticated={Boolean(session)} />
          )}

          {section === "privacy" && (
            <CompliancePortal />
          )}

          {section === "feedback" && (
            <FeedbackPanel targetType="settings" />
          )}
        </div>
      </div>
    </div>
  );
}
