import { Link, useLocation } from "react-router-dom";
import { Bot, Map, Navigation, Settings } from "lucide-react";

export default function ConsoleMobileNav() {
  const location = useLocation();

  const navs = [
    { path: "/app", label: "首页", icon: Bot, exact: true },
    { path: "/app/explore", label: "探索", icon: Map },
    { path: "/app/trips", label: "行程单", icon: Navigation },
    { path: "/app/settings", label: "设置", icon: Settings },
  ];

  const isNavActive = (path: string, exact?: boolean) => {
    if (exact) return location.pathname === path;
    return location.pathname.startsWith(path);
  };

  return (
    <nav className="qn-mobile-nav" aria-label="移动端导航">
      {navs.map((nav) => {
        const active = isNavActive(nav.path, nav.exact);
        return (
          <Link
            key={nav.path}
            to={nav.path}
            aria-label={nav.label}
            className={`qn-mobile-nav-item ${active ? "qn-mobile-nav-item-active" : ""}`}
          >
            <nav.icon size={18} />
            <span>{nav.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
