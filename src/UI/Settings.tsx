import { useState } from "react";
import { useAppSettings } from "../i18n";

type SettingsTab = "general" | "paths" | "updates";

const Settings = () => {
  const { language, direction, theme, setLanguage, setDirection, setTheme, t } =
    useAppSettings();
  const [activeTab, setActiveTab] = useState<SettingsTab>("general");

  const [closeBehavior, setCloseBehavior] = useState<"tray" | "quit">("tray");

  const [defaultPath, setDefaultPath] = useState("C:/Users/Downloads/Hameli");
  const [ytdlpVerified, setYtdlpVerified] = useState(false);
  const [ffmpegVerified, setFfmpegVerified] = useState(false);

  const [autoUpdate, setAutoUpdate] = useState(true);
  const [linkPolicy, setLinkPolicy] = useState<"auto" | "manual">("auto");

  const resetDefaults = () => {
    setLanguage("en");
    setDirection("ltr");
    setTheme("Auto");
    setCloseBehavior("tray");
    setDefaultPath("C:/Users/Downloads/Hameli");
    setAutoUpdate(true);
    setLinkPolicy("auto");
  };

  const pillTrackClass =
    "flex items-center gap-1 rounded-full bg-white/60 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] p-1";

  const pillBtnClass = (active: boolean) =>
    `rounded-full px-4 py-1 text-xs font-medium border transition-colors cursor-pointer ${
      active
        ? "bg-slate-900 border-slate-900 text-white dark:bg-[#1E293B] dark:border-[#475569] dark:text-[#F8FAFC]"
        : "border-transparent text-slate-600 hover:bg-white dark:bg-[#0F172A] dark:border-[#1E293B] dark:text-[#94A3B8] dark:hover:bg-[#1E293B]/60"
    }`;

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            {t.settings.title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-[#94A3B8]">
            {t.settings.subtitle}
          </p>
        </div>

        {/* Top Tabs */}
        <div className="flex items-center gap-1 rounded-full bg-slate-50/65 dark:bg-[#0F172A] backdrop-blur-xs border border-black/10 dark:border-[#1E293B] p-1">
          {(
            [
              { id: "general", label: t.settings.tabs.general },
              { id: "paths", label: t.settings.tabs.paths },
              { id: "updates", label: t.settings.tabs.updates },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? "bg-slate-900 text-white dark:bg-[#F1F5F9] dark:text-[#0F172A]"
                  : "text-slate-600 hover:bg-white dark:text-[#94A3B8] dark:hover:bg-[#1E293B]/60"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {activeTab === "general" && (
        <section className="rounded-3xl bg-slate-50/65 dark:bg-[#111827] backdrop-blur-xs border border-black/10 dark:border-[#1F2937] p-6 flex flex-col gap-5">
          {/* Language */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-[#F8FAFC]">
                {t.settings.language}
              </p>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                {t.settings.languageDesc}
              </p>
            </div>
            <div className={pillTrackClass}>
              {(
                [
                  { id: "en", label: "English" },
                  { id: "ar", label: "العربية" },
                ] as const
              ).map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => setLanguage(lang.id)}
                  className={pillBtnClass(language === lang.id)}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          {/* Direction RTL / LTR */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-black/5 dark:border-[#1E293B]">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-[#F8FAFC]">
                {t.settings.direction}
              </p>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                {t.settings.directionDesc}
              </p>
            </div>
            <div className={pillTrackClass}>
              {(
                [
                  { id: "ltr", label: "LTR" },
                  { id: "rtl", label: "RTL" },
                ] as const
              ).map((dir) => (
                <button
                  key={dir.id}
                  type="button"
                  onClick={() => setDirection(dir.id)}
                  className={pillBtnClass(direction === dir.id)}
                >
                  {dir.label}
                </button>
              ))}
            </div>
          </div>

          {/* Theme */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-black/5 dark:border-[#1E293B]">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-[#F8FAFC]">
                {t.settings.theme}
              </p>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                {t.settings.themeDesc}
              </p>
            </div>
            <div className={pillTrackClass}>
              {(["Light", "Dark", "Auto"] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setTheme(item)}
                  className={pillBtnClass(theme === item)}
                >
                  {t.settings.themes[item]}
                </button>
              ))}
            </div>
          </div>

          {/* Close Behavior */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-black/5 dark:border-[#1E293B]">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-[#F8FAFC]">
                {t.settings.closeBehavior}
              </p>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                {t.settings.closeDesc}
              </p>
            </div>
            <div className={pillTrackClass}>
              <button
                type="button"
                onClick={() => setCloseBehavior("tray")}
                className={pillBtnClass(closeBehavior === "tray")}
              >
                {t.settings.minimizeTray}
              </button>
              <button
                type="button"
                onClick={() => setCloseBehavior("quit")}
                className={pillBtnClass(closeBehavior === "quit")}
              >
                {t.settings.quitApp}
              </button>
            </div>
          </div>
        </section>
      )}

      {activeTab === "paths" && (
        <section className="rounded-3xl bg-slate-50/65 dark:bg-[#111827] backdrop-blur-xs border border-black/10 dark:border-[#1F2937] p-6 flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-slate-900 dark:text-[#F8FAFC]">
              {t.settings.defaultFolder}
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                dir="ltr"
                value={defaultPath}
                onChange={(e) => setDefaultPath(e.target.value)}
                className="flex-1 rounded-full bg-white/80 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] px-4 py-2 text-xs text-slate-800 dark:text-[#F8FAFC] outline-none"
              />
              <button
                type="button"
                className="rounded-full bg-white dark:bg-[#1E293B] border border-black/10 dark:border-[#475569] px-4 py-2 text-xs font-medium text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-900 hover:text-white dark:hover:bg-[#334155] transition-colors cursor-pointer"
              >
                {t.settings.change}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-3 pt-4 border-t border-black/5 dark:border-[#1E293B]">
            <div className="rounded-full bg-white/70 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  yt-dlp
                </p>
                <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                  {ytdlpVerified
                    ? t.settings.verifiedYtdlp
                    : t.settings.detectedYtdlp}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setYtdlpVerified(true)}
                className="rounded-full bg-slate-900 dark:bg-[#1E293B] dark:border dark:border-[#475569] px-4 py-1.5 text-xs font-medium text-white dark:text-[#F8FAFC] hover:bg-slate-800 dark:hover:bg-[#334155] cursor-pointer"
              >
                {t.settings.checkTest}
              </button>
            </div>

            <div className="rounded-full bg-white/70 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  ffmpeg
                </p>
                <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                  {ffmpegVerified
                    ? t.settings.verifiedFfmpeg
                    : t.settings.detectedFfmpeg}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFfmpegVerified(true)}
                className="rounded-full bg-slate-900 dark:bg-[#1E293B] dark:border dark:border-[#475569] px-4 py-1.5 text-xs font-medium text-white dark:text-[#F8FAFC] hover:bg-slate-800 dark:hover:bg-[#334155] cursor-pointer"
              >
                {t.settings.checkTest}
              </button>
            </div>
          </div>
        </section>
      )}

      {activeTab === "updates" && (
        <section className="rounded-3xl bg-slate-50/65 dark:bg-[#111827] backdrop-blur-xs border border-black/10 dark:border-[#1F2937] p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-[#F8FAFC]">
                {t.settings.autoUpdate}
              </p>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                {t.settings.autoUpdateDesc}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAutoUpdate((v) => !v)}
              className={pillBtnClass(autoUpdate)}
            >
              {autoUpdate ? t.settings.enabled : t.settings.disabled}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-black/5 dark:border-[#1E293B]">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-[#F8FAFC]">
                {t.settings.linkPolicy}
              </p>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                {t.settings.linkPolicyDesc}
              </p>
            </div>
            <div className={pillTrackClass}>
              <button
                type="button"
                onClick={() => setLinkPolicy("auto")}
                className={pillBtnClass(linkPolicy === "auto")}
              >
                {t.settings.onPaste}
              </button>
              <button
                type="button"
                onClick={() => setLinkPolicy("manual")}
                className={pillBtnClass(linkPolicy === "manual")}
              >
                {t.settings.manualOnly}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-black/5 dark:border-[#1E293B]">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-[#F8FAFC]">
                {t.settings.resetTitle}
              </p>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                {t.settings.resetDesc}
              </p>
            </div>
            <button
              type="button"
              onClick={resetDefaults}
              className="rounded-full bg-white dark:bg-[#0F172A] border border-rose-200 dark:border-rose-500/30 px-5 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
            >
              {t.settings.resetBtn}
            </button>
          </div>
        </section>
      )}
    </>
  );
};

export default Settings;
