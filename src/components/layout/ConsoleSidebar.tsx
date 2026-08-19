import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Bot,
  ChevronLeft,
  ChevronRight,
  Compass,
  LogOut,
  Map,
  MapPin,
  Navigation,
  Plus,
  Settings,
  User,
} from "lucide-react";
import type { SupportedCity } from "../../types/city";
import type { AuthSession } from "../../types/auth";
import type { Conversation } from "../../types/conversation";
import { authService } from "../../services/authService";
import { conversationService, subscribeConversations } from "../../services/conversationService";
import ConversationHistory from "../agent/ConversationHistory";

type SidebarWorkspaceProps = {
  city: SupportedCity;
  session?: AuthSession;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onCityClick: () => void;
  onAuthChange: () => void;
  /** Called after any navigation action (used by the mobile drawer to close). */
  onNavigate?: () => void;
};

/**
 * Shared workspace content: brand, new-conversation, global navigation,
 * conversation history (only on /app), city, settings and account.
 * Rendered inside the desktop `aside` and the mobile drawer.
 */
export function SidebarWorkspace({
  city,
  session,
  collapsed,
  onToggleCollapse,
  onCityClick,
  onAuthChange,
  onNavigate,
}: SidebarWorkspaceProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const isAppHome = location.pathname === "/app";
  const activeConvId = new URLSearchParams(location.search).get("conversation") || undefined;

  const [conversations, setConversations] = useState<Conversation[]>(() => conversationService.list());

  useEffect(() => subscribeConversations(() => setConversations(conversationService.list())), []);

  const goToConversation = (id: string) => {
    navigate(`/app?conversation=${id}`);
    onNavigate?.();
  };

  const handleNew = () => {
    // Reuse the existing empty draft (default title, no messages) so repeated
    // clicks focus it instead of creating endless "新建旅行对话" sessions.
    const draft = conversationService.findReusableDraft();
    goToConversation(draft?.id ?? conversationService.create(city.id, "新建旅行对话").id);
  };

  const handleRename = (id: string, newTitle: string) => {
    conversationService.rename(id, newTitle);
  };

  const handleDelete = (id: string) => {
    conversationService.delete(id);
    if (activeConvId === id) navigate("/app");
    onNavigate?.();
  };

  const handleLogout = async () => {
    await authService.logout();
    onAuthChange();
    navigate("/");
    onNavigate?.();
  };

  const mainNavs = [
    { path: "/app", label: "首页", icon: Bot, exact: true },
    { path: "/app/explore", label: "探索", icon: Map },
    { path: "/app/trips", label: "行程单", icon: Navigation },
  ];

  const isNavActive = (path: string, exact?: boolean) =>
    exact ? location.pathname === path : location.pathname.startsWith(path);

  return (
    <>
      {/* Top: brand + collapse toggle */}
      <div className="qn-sidebar-header">
        <Link to="/" className="qn-brand" aria-label="返回去哪玩首页">
          <span className="qn-brand-mark">
            <Compass size={18} />
          </span>
          {!collapsed && (
            <span className="qn-brand-copy">
              <span className="qn-brand-title">去哪玩</span>
              <span className="qn-brand-subtitle">Travel Agent</span>
            </span>
          )}
        </Link>
        <button
          onClick={onToggleCollapse}
          aria-label={collapsed ? "展开侧边栏" : "折叠侧边栏"}
          title={collapsed ? "展开侧边栏" : "折叠侧边栏"}
          className="qn-sidebar-toggle"
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {/* Conversation history lives here, only on /app. */}
      {isAppHome && (
        <div className="qn-history">
          <button onClick={handleNew} className="qn-sidebar-action" title="新建对话">
            <Plus size={16} />
            {!collapsed && <span>新建对话</span>}
          </button>
          <div className="qn-history-list">
            <ConversationHistory
              conversations={conversations}
              activeId={activeConvId}
              collapsed={collapsed}
              onSelect={goToConversation}
              onRename={handleRename}
              onDelete={handleDelete}
            />
          </div>
        </div>
      )}

      {/* Primary navigation */}
      <nav className="qn-sidebar-section" aria-label="主控制台导航">
        {mainNavs.map((nav) => {
          const active = isNavActive(nav.path, nav.exact);
          return (
            <Link
              key={nav.path}
              to={nav.path}
              title={nav.label}
              aria-label={nav.label}
              onClick={onNavigate}
              className={`qn-nav-item ${active ? "qn-nav-item-active" : ""}`}
            >
              <nav.icon size={16} />
              {!collapsed && <span>{nav.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Bottom: city, settings, account */}
      <div className="qn-sidebar-bottom">
        <button
          onClick={() => {
            onCityClick();
            onNavigate?.();
          }}
          className="qn-nav-item"
          title={`当前城市: ${city.name}`}
        >
          <MapPin size={16} />
          {!collapsed && <span className="qn-history-title">{city.name}</span>}
        </button>
        <Link
          to="/app/settings"
          title="设置"
          aria-label="设置"
          onClick={onNavigate}
          className={`qn-nav-item ${isNavActive("/app/settings") ? "qn-nav-item-active" : ""}`}
        >
          <Settings size={16} />
          {!collapsed && <span>设置</span>}
        </Link>

        {session ? (
          <div className={`qn-nav-item ${collapsed ? "qn-sidebar-collapsed" : ""}`} style={{ cursor: "default" }}>
            <span className="qn-brand-mark" style={{ width: 28, height: 28 }}>
              <User size={14} />
            </span>
            {!collapsed && (
              <>
                <span className="qn-history-title">{session.user.nickname || session.user.email}</span>
                <button
                  onClick={handleLogout}
                  title="退出登录"
                  aria-label="退出登录"
                  className="qn-history-action"
                >
                  <LogOut size={14} />
                </button>
              </>
            )}
          </div>
        ) : (
          <Link
            to="/login"
            title="登录账号"
            aria-label="登录账号"
            onClick={onNavigate}
            className="qn-nav-item"
          >
            <User size={16} />
            {!collapsed && <span>登录 / 注册</span>}
          </Link>
        )}
      </div>
    </>
  );
}

type ConsoleSidebarProps = {
  city: SupportedCity;
  session?: AuthSession;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onCityClick: () => void;
  onAuthChange: () => void;
};

export default function ConsoleSidebar({ collapsed, ...props }: ConsoleSidebarProps) {
  return (
    <aside className={`qn-sidebar ${collapsed ? "qn-sidebar-collapsed" : ""}`}>
      <SidebarWorkspace {...props} collapsed={collapsed} />
    </aside>
  );
}
