import { useAppSettings } from "../../i18n";
import { pillBtnClass, pillTrackClass } from "./styles";

type GeneralSettingsProps = {
  closeBehavior: "tray" | "quit";
  onChangeCloseBehavior: (behavior: "tray" | "quit") => void;
};

const GeneralSettings = ({
  closeBehavior,
  onChangeCloseBehavior,
}: GeneralSettingsProps) => {
  const { language, direction, theme, setLanguage, setDirection, setTheme, t } =
    useAppSettings();

  return (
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
            onClick={() => onChangeCloseBehavior("tray")}
            className={pillBtnClass(closeBehavior === "tray")}
          >
            {t.settings.minimizeTray}
          </button>
          <button
            type="button"
            onClick={() => onChangeCloseBehavior("quit")}
            className={pillBtnClass(closeBehavior === "quit")}
          >
            {t.settings.quitApp}
          </button>
        </div>
      </div>
    </section>
  );
};

export default GeneralSettings;
