import { useAppSettings } from "../../i18n";
import { pillBtnClass, pillTrackClass } from "./styles";

type UpdatesSettingsProps = {
  autoUpdate: boolean;
  linkPolicy: "auto" | "manual";
  onToggleAutoUpdate: () => void;
  onChangeLinkPolicy: (policy: "auto" | "manual") => void;
  onResetDefaults: () => void;
};

const UpdatesSettings = ({
  autoUpdate,
  linkPolicy,
  onToggleAutoUpdate,
  onChangeLinkPolicy,
  onResetDefaults,
}: UpdatesSettingsProps) => {
  const { t } = useAppSettings();

  return (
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
          onClick={onToggleAutoUpdate}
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
            onClick={() => onChangeLinkPolicy("auto")}
            className={pillBtnClass(linkPolicy === "auto")}
          >
            {t.settings.onPaste}
          </button>
          <button
            type="button"
            onClick={() => onChangeLinkPolicy("manual")}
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
          onClick={onResetDefaults}
          className="rounded-full bg-white dark:bg-[#0F172A] border border-rose-200 dark:border-rose-500/30 px-5 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
        >
          {t.settings.resetBtn}
        </button>
      </div>
    </section>
  );
};

export default UpdatesSettings;
