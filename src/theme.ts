export type ThemePreference = "day" | "night" | "system";

export const themeOptions: Array<{
  id: ThemePreference;
  name: string;
  description: string;
  colors: [string, string, string];
}> = [
  { id: "day", name: "白天", description: "暖白画布、近黑文字", colors: ["#F7F7F5", "#FFFFFF", "#171717"] },
  { id: "night", name: "黑夜", description: "中性黑画布、浅色文字", colors: ["#111113", "#1D1D20", "#F3F3F1"] },
  { id: "system", name: "跟随系统", description: "根据系统外观自动切换", colors: ["#F7F7F5", "#FFFFFF", "#171717"] },
];

const storageKey = "qunawan.theme";

export function getThemePreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  const stored = localStorage.getItem(storageKey) as ThemePreference | null;
  return themeOptions.some((theme) => theme.id === stored) ? stored! : "system";
}

const resolveTheme = (preference: ThemePreference): "day" | "night" => {
  if (preference === "system") {
    return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "night" : "day";
  }
  return preference;
};

export function applyTheme(preference: ThemePreference) {
  if (typeof document === "undefined") return;
  localStorage.setItem(storageKey, preference);
  document.documentElement.dataset.themePreference = preference;
  document.documentElement.dataset.theme = resolveTheme(preference);
}

export function initializeTheme() {
  if (typeof window === "undefined") return;
  applyTheme(getThemePreference());
  // Follow system changes while the preference is "system".
  window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener?.("change", (event) => {
    if (getThemePreference() !== "system") return;
    document.documentElement.dataset.theme = event.matches ? "night" : "day";
  });
}
