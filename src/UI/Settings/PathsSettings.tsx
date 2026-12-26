import { useState } from "react";
import { useAppSettings } from "../../i18n";
import { FolderIcon } from "../components/Icons";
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
            {outputDir || "System Downloads"}
          </p>
          <button
            type="button"
            aria-label={t.settings.change}
            className="rounded-full bg-white dark:bg-[#1E293B] border border-black/10 dark:border-[#475569] p-2 text-xs font-medium text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-900 hover:text-white dark:hover:bg-[#334155] transition-colors cursor-pointer shrink-0"
            onClick={onPickFolder}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
          >
            <FolderIcon open={isHovered} />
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
