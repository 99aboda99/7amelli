import { useColorScheme } from "react-native";
import { DARK_THEME, LIGHT_THEME, type HameliTheme } from "../theme";
import { TRANSLATIONS } from "../i18n";
import { useAppStore } from "../store/useAppStore";

export function useHameliUi(): {
  theme: HameliTheme;
  t: (typeof TRANSLATIONS)["ar"] | (typeof TRANSLATIONS)["en"];
  isRtl: boolean;
} {
  const systemScheme = useColorScheme();
  const themeMode = useAppStore((s) => s.themeMode);
  const language = useAppStore((s) => s.language);

  const isDark =
    themeMode === "Dark" || (themeMode === "Auto" && systemScheme !== "light");
  return {
    theme: isDark ? DARK_THEME : LIGHT_THEME,
    t: TRANSLATIONS[language],
    isRtl: language === "ar",
  };
}
