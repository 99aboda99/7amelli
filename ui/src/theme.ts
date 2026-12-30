export type ThemeMode = "Auto" | "Light" | "Dark";

export interface HameliTheme {
  isDark: boolean;
  canvas: string;
  card: string;
  cardSubtle: string;
  sidebar: string;
  border: string;
  divider: string;
  pillInactiveBg: string;
  pillInactiveBorder: string;
  pillInactiveText: string;
  pillActiveBg: string;
  pillActiveBorder: string;
  pillActiveText: string;
  primaryButtonBg: string;
  primaryButtonText: string;
  textPrimary: string;
  textSecondary: string;
  emerald: string;
  emeraldSoft: string;
  danger: string;
  dangerSoft: string;
}

/** Exact color palette matching Hameli Desktop (`desktop/src/index.css`) — calm slate glass, no neon borders. */
export const DARK_THEME: HameliTheme = {
  isDark: true,
  canvas: "#0B0F17",
  card: "#111827",
  cardSubtle: "#0F172A",
  sidebar: "rgba(15, 23, 42, 0.88)",
  border: "#1F2937",
  divider: "#1E293B",
  pillInactiveBg: "#0F172A",
  pillInactiveBorder: "#1E293B",
  pillInactiveText: "#94A3B8",
  pillActiveBg: "#1E293B",
  pillActiveBorder: "#475569",
  pillActiveText: "#F8FAFC",
  primaryButtonBg: "#F1F5F9",
  primaryButtonText: "#0F172A",
  textPrimary: "#F8FAFC",
  textSecondary: "#94A3B8",
  emerald: "#10B981",
  emeraldSoft: "rgba(16, 185, 129, 0.14)",
  danger: "#FB7185",
  dangerSoft: "rgba(244, 63, 94, 0.14)",
};

export const LIGHT_THEME: HameliTheme = {
  isDark: false,
  canvas: "#F1F5F9",
  card: "#F8FAFC",
  cardSubtle: "#FFFFFF",
  sidebar: "rgba(248, 250, 252, 0.92)",
  border: "rgba(15, 23, 42, 0.10)",
  divider: "rgba(15, 23, 42, 0.06)",
  pillInactiveBg: "#FFFFFF",
  pillInactiveBorder: "rgba(15, 23, 42, 0.10)",
  pillInactiveText: "#64748B",
  pillActiveBg: "#0F172A",
  pillActiveBorder: "#0F172A",
  pillActiveText: "#FFFFFF",
  primaryButtonBg: "#0F172A",
  primaryButtonText: "#FFFFFF",
  textPrimary: "#0F172A",
  textSecondary: "#64748B",
  emerald: "#059669",
  emeraldSoft: "rgba(16, 185, 129, 0.12)",
  danger: "#E11D48",
  dangerSoft: "rgba(225, 29, 72, 0.10)",
};
