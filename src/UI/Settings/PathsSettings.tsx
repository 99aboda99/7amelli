import { useState } from "react";
import { useAppSettings } from "../../i18n";
import type { BinariesStatus, BinariesVersions } from "../../global";

type PathsSettingsProps = {
  outputDir: string;
  binaries: BinariesStatus | null;
  versions: BinariesVersions | null;
  checkingVersions: boolean;
  onPickFolder: () => void;
  onCheckVersions: () => void;
};

const PathsSettings = ({
  outputDir,
  binaries,
  versions,
  checkingVersions,
  onPickFolder,
  onCheckVersions,
}: PathsSettingsProps) => {
  const { t } = useAppSettings();
  const [isHovered, setIsHovered] = useState(false);

  const renderBinaryLabel = (
    version: string | null | undefined,
    pathFound: string | null | undefined,
    fallbackText: string,
  ) => {
    if (version) return `v${version.replace(/^v/i, "")}`;
    if (binaries && !pathFound) return "Not found";
    return fallbackText;
  };

  return (
    <section className="rounded-3xl bg-slate-50/65 dark:bg-[#111827] backdrop-blur-xs border border-black/10 dark:border-[#1F2937] p-6 flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-slate-900 dark:text-[#F8FAFC]">
          {t.settings.defaultFolder}
        </span>
        <div className="flex items-center justify-between gap-2 rounded-full bg-white/80 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] ps-4 pe-1.5 py-1.5">
          <p
            dir="ltr"
            className="flex-1 text-xs text-slate-800 dark:text-[#F8FAFC] truncate select-all"
          >
            {outputDir}
          </p>
          <button
            type="button"
            aria-label={t.settings.change}
            className="rounded-full bg-white dark:bg-[#1E293B] border border-black/10 dark:border-[#475569] p-2 text-xs font-medium text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-900 hover:text-white dark:hover:bg-[#334155] transition-colors cursor-pointer shrink-0"
            onClick={onPickFolder}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
          >
            {isHovered ? (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                fill="currentColor"
                viewBox="0 0 16 16"
              >
                <path d="M14.43,7c.27.04.47.29.43.56l-.64,5.13c-.09.75-.73,1.31-1.49,1.31H3.27c-.76,0-1.4-.56-1.49-1.31l-.64-5.13s-.01-.04-.01-.06c0-.28.23-.5.5-.5h12.8Z" />
                <path d="M14.37,7H1.63c-.27,0-.5.22-.5.5,0,.02,0,.04.01.06l.64,5.13c.09.75.73,1.31,1.49,1.31h9.46c.76,0,1.4-.56,1.49-1.31l.64-5.13c.04-.27-.16-.52-.43-.56h-.06ZM6.83,3.85c-.46-.52-1.01-.85-1.57-.85h-2.76c-.28,0-.5.22-.5.5v2.5h12v-.5c0-.28-.22-.5-.5-.5h-4.5c-.96,0-1.71-.63-2.17-1.15ZM5.26,2c.96,0,1.76.56,2.31,1.18.42.47.91.82,1.43.82h4.5c.83,0,1.5.67,1.5,1.5v.64c.57.26.94.88.86,1.55l-.64,5.12c-.16,1.25-1.23,2.19-2.49,2.19H3.27c-1.26,0-2.33-.94-2.48-2.19L.15,7.69c-.09-.65.26-1.27.85-1.55v-2.64c0-.83.67-1.5,1.5-1.5h2.76Z" />
              </svg>
            ) : (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                fill="currentColor"
                viewBox="0 0 16 16"
              >
                <path d="M1 3.5A1.5 1.5 0 0 1 2.5 2h2.764c.958 0 1.76.56 2.311 1.184C7.985 3.648 8.48 4 9 4h4.5A1.5 1.5 0 0 1 15 5.5v.64c.57.265.94.876.856 1.546l-.64 5.124A2.5 2.5 0 0 1 12.733 15H3.266a2.5 2.5 0 0 1-2.481-2.19l-.64-5.124A1.5 1.5 0 0 1 1 6.14zM2 6h12v-.5a.5.5 0 0 0-.5-.5H9c-.964 0-1.71-.629-2.174-1.154C6.374 3.334 5.82 3 5.264 3H2.5a.5.5 0 0 0-.5.5zm-.367 1a.5.5 0 0 0-.496.562l.64 5.124A1.5 1.5 0 0 0 3.266 14h9.468a1.5 1.5 0 0 0 1.489-1.314l.64-5.124A.5.5 0 0 0 14.367 7z" />
              </svg>
            )}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 pt-4 border-t border-black/5 dark:border-[#1E293B]">
        <div className="rounded-full px-4 py-2.5 flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
            yt-dlp
          </p>
          <p
            dir="ltr"
            className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]"
          >
            {renderBinaryLabel(
              versions?.["yt-dlp"],
              binaries?.ytdlp,
              t.settings.detectedYtdlp,
            )}
          </p>
        </div>

        <div className="rounded-full px-4 py-2.5 flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
            ffmpeg
          </p>
          <p
            dir="ltr"
            className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]"
          >
            {renderBinaryLabel(
              versions?.ffmpeg,
              binaries?.ffmpeg,
              t.settings.detectedFfmpeg,
            )}
          </p>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            disabled={checkingVersions}
            onClick={onCheckVersions}
            className="rounded-full bg-slate-900 dark:bg-[#1E293B] dark:border dark:border-[#475569] px-5 py-2 text-xs font-medium text-white dark:text-[#F8FAFC] hover:bg-slate-800 dark:hover:bg-[#334155] disabled:opacity-60 transition-colors cursor-pointer disabled:bg-transparent disabled:hover:bg-transparent disabled:border disabled:border-slate-900 disabled:text-slate-900 disabled:cursor-not-allowed disabled:dark:border-[#475569] disabled:dark:text-[#F8FAFC]"
          >
            {checkingVersions ? t.settings.checking : t.settings.checkTest}
          </button>
        </div>
      </div>
    </section>
  );
};

export default PathsSettings;
