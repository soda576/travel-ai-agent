type ConsoleUIPreference = {
  sidebarCollapsed: boolean;
};

const STORAGE_KEY = "qunawan.console_ui";

const defaultPreference: ConsoleUIPreference = {
  sidebarCollapsed: false,
};

let memoryStore: Record<string, string> = {};

const getStorage = () => {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  return {
    getItem: (key: string) => memoryStore[key] ?? null,
    setItem: (key: string, val: string) => {
      memoryStore[key] = val;
    },
    removeItem: (key: string) => {
      delete memoryStore[key];
    },
    clear: () => {
      memoryStore = {};
    },
  };
};

const getPreferences = (): ConsoleUIPreference => {
  try {
    const raw = getStorage().getItem(STORAGE_KEY);
    if (!raw) return defaultPreference;
    const parsed = JSON.parse(raw) as Partial<ConsoleUIPreference>;
    return {
      sidebarCollapsed: typeof parsed.sidebarCollapsed === "boolean" ? parsed.sidebarCollapsed : false,
    };
  } catch {
    return defaultPreference;
  }
};

const savePreferences = (pref: ConsoleUIPreference): void => {
  try {
    getStorage().setItem(STORAGE_KEY, JSON.stringify(pref));
  } catch {
    // Ignore storage errors
  }
};

export const uiPreferenceService = {
  getSidebarCollapsed(): boolean {
    return getPreferences().sidebarCollapsed;
  },

  setSidebarCollapsed(value: boolean): void {
    const current = getPreferences();
    savePreferences({ ...current, sidebarCollapsed: value });
  },

  _resetMemoryStore(): void {
    memoryStore = {};
  },

  _setRawForTesting(raw: string): void {
    memoryStore[STORAGE_KEY] = raw;
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, raw);
    }
  },
};
