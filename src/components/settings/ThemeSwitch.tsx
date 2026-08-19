import { useState } from "react";
import { Check, Moon, Monitor, Sun } from "lucide-react";
import { applyTheme, getThemePreference, type ThemePreference } from "../../theme";

export default function ThemeSwitch({ compact = false }: { compact?: boolean }) {
  const [selected, setSelected] = useState<ThemePreference>(getThemePreference());

  const changeTheme = (theme: ThemePreference) => {
    setSelected(theme);
    applyTheme(theme);
  };

  const options: Array<{ id: ThemePreference; name: string; description: string; icon: typeof Sun }> = [
    { id: "day", name: "白天", description: "暖白画布", icon: Sun },
    { id: "night", name: "黑夜", description: "中性黑画布", icon: Moon },
    { id: "system", name: "跟随系统", description: "随系统自动切换", icon: Monitor },
  ];

  return (
    <section className={`theme-switch ${compact ? "theme-switch-compact" : ""}`} aria-label="主题切换">
      <div className="theme-switch-heading">
        <span>主题</span>
        <strong>{options.find((option) => option.id === selected)?.name ?? "白天"}</strong>
      </div>
      <div className="theme-switch-grid theme-switch-clean-grid">
        {options.map((option) => {
          const active = selected === option.id;
          const Icon = option.icon;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={active}
              className={`theme-option theme-option-clean ${active ? "active" : ""}`}
              onClick={() => changeTheme(option.id)}
            >
              <span className="theme-option-symbol"><Icon size={18} /></span>
              <b>{option.name}</b>
              <small>{option.description}</small>
              {active && <Check size={15} />}
            </button>
          );
        })}
      </div>
    </section>
  );
}
