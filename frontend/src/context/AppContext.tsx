import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../api/client";
import { TRANSLATIONS } from "../i18n/translations";
import { ActivityItem, HealthData, Language } from "../types";

interface AppContextValue {
  language: Language;
  setLanguage: (lang: Language) => Promise<void>;
  t: (key: string) => string;
  health: HealthData | null;
  healthLoading: boolean;
  refreshHealth: () => Promise<void>;
  recentActivity: ActivityItem[];
  refreshActivity: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem("cyberesq_lang");
    return saved === "Hindi" ? "Hindi" : "English";
  });
  const [health, setHealth] = useState<HealthData | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [recentActivity, setRecentActivity] = useState<ActivityItem[]>([]);

  const refreshHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      const h = await api.getHealth();
      setHealth(h);
    } catch {
      setHealth(null);
    } finally {
      setHealthLoading(false);
    }
  }, []);

  const refreshActivity = useCallback(async () => {
    try {
      const dash = await api.getDashboard();
      setRecentActivity(dash.recent_activity || []);
    } catch {
      // ignore if backend unavailable
    }
  }, []);

  useEffect(() => {
    refreshHealth();
    refreshActivity();
    api
      .getSettings()
      .then((s) => {
        if (s.preferred_language === "Hindi" || s.preferred_language === "English") {
          setLanguageState(s.preferred_language);
          localStorage.setItem("cyberesq_lang", s.preferred_language);
        }
      })
      .catch(() => {
        // fallback to localStorage
      });
  }, [refreshHealth, refreshActivity]);

  const setLanguage = async (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem("cyberesq_lang", lang);
    try {
      await api.updateSettings({ preferred_language: lang });
    } catch {
      // keep local state even if backend temporarily offline
    }
  };

  const t = (key: string): string => {
    return TRANSLATIONS[language][key] || TRANSLATIONS.English[key] || key;
  };

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        t,
        health,
        healthLoading,
        refreshHealth,
        recentActivity,
        refreshActivity,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProvider");
  }
  return ctx;
}
