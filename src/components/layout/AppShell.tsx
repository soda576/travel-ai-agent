import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Bell, Compass, History, MapPin, UserRound, X } from "lucide-react";
import type { AppContextValue } from "../../appContext";
import type { SupportedCity } from "../../types/city";
import { uiPreferenceService } from "../../services/uiPreferenceService";
import ConsoleSidebar, { SidebarWorkspace } from "./ConsoleSidebar";
import ConsoleMobileNav from "./ConsoleMobileNav";

type AppShellProps = {
  city: SupportedCity;
  onCityClick: () => void;
  context: AppContextValue;
};

export default function AppShell({ city, onCityClick, context }: AppShellProps) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() => uiPreferenceService.getSidebarCollapsed());
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const lastActiveElementRef = useRef<HTMLElement | null>(null);

  const handleToggleCollapse = () => {
    const next = !collapsed;
    setCollapsed(next);
    uiPreferenceService.setSidebarCollapsed(next);
  };

  const accountLabel = context.session ? context.session.user.nickname : "登录 / 注册";
  const accountTo = context.session ? "/app/settings" : "/login";
  const isHome = location.pathname === "/" || location.pathname === "/app" || location.pathname === "/plan";
  const isAgent = location.pathname === "/app";

  // Close the mobile drawer on route change.
  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [location.pathname]);

  // Drawer: escape to close, focus restore, body scroll lock.
  useEffect(() => {
    if (!mobileDrawerOpen) return;
    lastActiveElementRef.current = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileDrawerOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
      lastActiveElementRef.current?.focus?.();
    };
  }, [mobileDrawerOpen]);

  const closeDrawer = () => {
    setMobileDrawerOpen(false);
    drawerCloseRef.current?.focus();
  };

  return (
    <div className="dashboard-page">
      {/* Console Sidebar for Desktop */}
      <ConsoleSidebar
        city={city}
        session={context.session}
        collapsed={collapsed}
        onToggleCollapse={handleToggleCollapse}
        onCityClick={onCityClick}
        onAuthChange={context.onAuthChange}
      />

      {/* Main App Content */}
      <main className="dashboard-main pb-16 md:pb-0">
        {!isHome && (
          <header className="dashboard-topbar">
            <div className="flex items-center gap-3 min-w-0">
              {isAgent && (
                <button
                  onClick={() => setMobileDrawerOpen(true)}
                  className="dashboard-icon-button md:hidden"
                  aria-label="历史对话"
                >
                  <History size={17} />
                </button>
              )}
              <Link to="/" className="dashboard-brand" aria-label="返回去哪玩首页">
                <span className="brand-mark">
                  <Compass size={16} />
                </span>
                <span className="hidden sm:inline">去哪玩</span>
              </Link>
            </div>

            <div className="dashboard-topbar-actions">
              <button type="button" className="dashboard-icon-button hidden md:inline-flex" aria-label="通知">
                <Bell size={16} />
              </button>
              <button
                type="button"
                className="dashboard-city-button"
                onClick={onCityClick}
                aria-label={`当前城市 ${city.name}`}
              >
                <MapPin size={15} />
                <span>{city.name}</span>
              </button>
              <Link to={accountTo} className="dashboard-account-button" aria-label={accountLabel}>
                <UserRound size={15} />
                <span className="hidden sm:inline">{accountLabel}</span>
              </Link>
            </div>
          </header>
        )}

        <section className="dashboard-content">
          <Outlet context={{ ...context, onCityClick, onOpenMobileHistory: () => setMobileDrawerOpen(true) }} />
        </section>

        <footer className="dashboard-footer">
          <span>去哪玩 · 周末出行规划控制台</span>
          <nav className="flex flex-wrap items-center gap-4" aria-label="合规链接">
            <NavLink to="/privacy">隐私</NavLink>
            <NavLink to="/terms">协议</NavLink>
            <NavLink to="/sources">来源声明</NavLink>
            <NavLink to="/feedback">反馈</NavLink>
          </nav>
        </footer>
      </main>

      {/* Mobile Bottom Navigation */}
      <ConsoleMobileNav />

      {/* Mobile History Drawer (slides from the LEFT) */}
      {mobileDrawerOpen && (
        <div className="qn-drawer-backdrop md:hidden" onClick={closeDrawer} aria-hidden="true" />
      )}
      {mobileDrawerOpen && (
        <div
          className="qn-drawer md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="历史对话"
        >
          <div className="flex items-center justify-between px-4 pt-4 pb-2">
            <span className="qn-brand-title" style={{ fontSize: 14 }}>去哪玩</span>
            <button
              ref={drawerCloseRef}
              onClick={closeDrawer}
              aria-label="关闭历史对话"
              className="qn-sidebar-toggle"
            >
              <X size={18} />
            </button>
          </div>
          <div className="qn-drawer-body">
            <SidebarWorkspace
              city={city}
              session={context.session}
              collapsed={false}
              onToggleCollapse={handleToggleCollapse}
              onCityClick={onCityClick}
              onAuthChange={context.onAuthChange}
              onNavigate={closeDrawer}
            />
          </div>
        </div>
      )}
    </div>
  );
}
