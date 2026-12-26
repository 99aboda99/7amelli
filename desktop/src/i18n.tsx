import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { ar } from "./i18n/locales/ar";
import { en } from "./i18n/locales/en";
import type {
  Direction,
  Language,
  PageKey,
  ResolvedTheme,
  ThemeMode,
} from "./i18n/types";

export type { Direction, Language, PageKey, ResolvedTheme, ThemeMode };

const translations = { en, ar } as const;
type TranslationBundle = (typeof translations)[Language];

type AppSettingsContextValue = {
  language: Language;
  direction: Direction;
  theme: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setLanguage: (lang: Language) => void;
  setDirection: (dir: Direction) => void;
  setTheme: (theme: ThemeMode) => void;
  t: TranslationBundle;
};

const AppSettingsContext = createContext<AppSettingsContextValue | null>(null);

const getSystemPrefersDark = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-color-scheme: dark)").matches;

export const AppSettingsProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguageState] = useState<Language>("en");
  const [direction, setDirectionState] = useState<Direction>("ltr");
  const [theme, setTheme] = useState<ThemeMode>("Auto");
  const [systemDark, setSystemDark] = useState<boolean>(getSystemPrefersDark);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(media.matches);
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, []);

  const resolvedTheme: ResolvedTheme =
    theme === "Auto"
      ? systemDark
        ? "dark"
        : "light"
      : theme === "Dark"
        ? "dark"
        : "light";

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    setDirectionState(lang === "ar" ? "rtl" : "ltr");
  };

  const setDirection = (dir: Direction) => {
    setDirectionState(dir);
  };

  useEffect(() => {
    document.documentElement.dir = direction;
    document.documentElement.lang = language;
  }, [direction, language]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", resolvedTheme === "dark");
  }, [resolvedTheme]);

  return (
    <AppSettingsContext.Provider
      value={{
        language,
        direction,
        theme,
        resolvedTheme,
        setLanguage,
        setDirection,
        setTheme,
        t: translations[language],
      }}
    >
      {children}
    </AppSettingsContext.Provider>
  );
};

export const useAppSettings = () => {
  const ctx = useContext(AppSettingsContext);
  if (!ctx) {
    throw new Error("useAppSettings must be used inside AppSettingsProvider");
  }
  return ctx;
};
