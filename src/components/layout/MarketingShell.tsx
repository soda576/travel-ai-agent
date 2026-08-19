import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useNavigate } from "react-router-dom";
import { Compass, LogIn, User, X } from "lucide-react";
import type { AppContextValue } from "../../appContext";
import type { SupportedCity } from "../../types/city";
import AuthForm from "../auth/AuthForm";

type MarketingShellProps = {
  city: SupportedCity;
  onCityClick: () => void;
  context: AppContextValue;
};

export default function MarketingShell({ city, onCityClick, context }: MarketingShellProps) {
  const navigate = useNavigate();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const session = context.session;

  // Escape closes the auth dialog; focus returns to the trigger.
  useEffect(() => {
    if (!authModalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAuthModalOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [authModalOpen]);

  return (
    <div className="marketing-shell min-h-screen bg-[var(--qn-canvas)] text-[var(--qn-ink)] flex flex-col font-sans">
      {/* Top Header Navigation */}
      <header className="marketing-header sticky top-0 z-50 bg-[var(--qn-canvas)]/90 border-b border-[var(--qn-line)] px-4 sm:px-8">
        <div className="marketing-header-inner max-w-7xl mx-auto flex items-center justify-between min-h-16">
          <Link to="/" className="marketing-brand flex items-center gap-2.5 group" data-testid="marketing-brand">
            <div className="marketing-brand-mark w-9 h-9 rounded-lg bg-[var(--qn-ink)] text-[var(--qn-canvas)] flex items-center justify-center transition-colors">
              <Compass className="w-5 h-5" />
            </div>
            <div className="marketing-brand-copy">
              <span className="text-lg font-bold tracking-tight text-[var(--qn-ink)]">
                去哪玩
              </span>
              <span className="hidden sm:inline-block ml-2 text-xs px-2 py-0.5 rounded-full bg-[var(--qn-surface-muted)] text-[var(--qn-muted)] font-medium">
                Weekend Travel Agent
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[var(--qn-body)]" aria-label="营销导航">
            <a href="#workflow" className="hover:text-[var(--qn-ink)] transition-colors">工作方式</a>
            <a href="#trust" className="hover:text-[var(--qn-ink)] transition-colors">数据与来源</a>
            <Link to="/sources" className="hover:text-[var(--qn-ink)] transition-colors">内容来源</Link>
          </nav>

          <div className="marketing-actions flex items-center gap-3">
            <button
              onClick={onCityClick}
              className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--qn-line)] bg-[var(--qn-surface)] hover:bg-[var(--qn-surface-muted)] text-xs font-bold text-[var(--qn-body)] transition-colors"
              aria-label={`当前城市 ${city.name}`}
            >
              <span>{city.name}</span>
            </button>

            <button
              onClick={() => navigate("/app")}
              className="marketing-start flex items-center gap-2 px-3 sm:px-4 h-10 rounded-lg bg-[var(--qn-ink)] hover:opacity-90 text-[var(--qn-canvas)] text-sm font-semibold transition-opacity"
              data-testid="marketing-start"
            >
              <span className="sm:hidden">规划</span>
              <span className="hidden sm:inline">开始规划</span>
            </button>

            {session ? (
              <button
                onClick={() => navigate("/app/settings")}
                className="marketing-account flex items-center justify-center gap-2 w-10 h-10 sm:w-auto sm:px-3.5 rounded-lg border border-[var(--qn-line)] bg-[var(--qn-surface)] hover:bg-[var(--qn-surface-muted)] text-sm font-medium text-[var(--qn-ink)] transition-colors"
                data-testid="marketing-user"
                aria-label="账户设置"
              >
                <User className="w-4 h-4 text-[var(--qn-body)]" />
                <span className="hidden sm:inline">{session.user.nickname || session.user.email}</span>
              </button>
            ) : (
              <button
                onClick={() => setAuthModalOpen(true)}
                className="marketing-login flex items-center justify-center gap-2 w-10 h-10 sm:w-auto sm:px-3.5 rounded-lg border border-[var(--qn-line)] bg-[var(--qn-surface)] hover:bg-[var(--qn-surface-muted)] text-sm font-medium text-[var(--qn-ink)] transition-colors"
                data-testid="marketing-login"
                aria-label="登录 / 注册"
              >
                <LogIn className="w-4 h-4 text-[var(--qn-body)]" />
                <span className="hidden sm:inline">登录 / 注册</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Body */}
      <main className="flex-1">
        <Outlet context={context} />
      </main>

      {/* Footer */}
      <footer className="bg-[var(--qn-surface)] border-t border-[var(--qn-line)] py-10 px-4 sm:px-8 mt-16">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 text-sm text-[var(--qn-muted)]">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[var(--qn-body)]" />
            <span className="font-bold text-[var(--qn-ink)]">去哪玩 Weekend Travel</span>
            <span>© 2026</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-xs sm:text-sm">
            <Link to="/privacy" className="hover:text-[var(--qn-ink)] transition-colors">隐私政策</Link>
            <Link to="/terms" className="hover:text-[var(--qn-ink)] transition-colors">用户协议</Link>
            <Link to="/sources" className="hover:text-[var(--qn-ink)] transition-colors">内容与数据来源</Link>
            <Link to="/feedback" className="hover:text-[var(--qn-ink)] transition-colors">意见反馈</Link>
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="hover:text-[var(--qn-ink)] transition-colors">
              © OpenStreetMap contributors
            </a>
          </div>
        </div>
      </footer>

      {/* Modal Auth Dialog */}
      {authModalOpen && (
        <div className="ui-modal-backdrop" onClick={() => setAuthModalOpen(false)}>
          <div
            className="ui-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="marketing-auth-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              ref={closeRef}
              onClick={() => setAuthModalOpen(false)}
              className="ui-modal-close"
              aria-label="关闭登录框"
            >
              <X size={18} />
            </button>
            <div className="px-6 pt-6 pb-2">
              <h3 id="marketing-auth-title" className="text-xl font-bold text-[var(--qn-ink)]">登录 / 注册 去哪玩</h3>
              <p className="text-xs text-[var(--qn-muted)] mt-1">云端同步多端行程与出行足迹</p>
            </div>
            <div className="px-6 pb-6">
              <AuthForm
                cityId={city.id}
                session={session}
                onAuthChange={() => {
                  context.onAuthChange();
                  setAuthModalOpen(false);
                }}
                onSuccess={() => setAuthModalOpen(false)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
