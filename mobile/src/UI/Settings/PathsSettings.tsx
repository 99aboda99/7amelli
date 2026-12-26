import { useEffect, useState } from "react";
import { useAppSettings } from "../../i18n";
import { FolderIcon } from "../components/Icons";
import type { BinariesStatus, BinariesVersions } from "../../global";
import { isValidHttpUrl } from "../../utils/validation";

type PathsSettingsProps = {
  outputDir: string;
  serverUrl: string;
  binaries: BinariesStatus | null;
  versions: BinariesVersions | null;
  checkingVersions: boolean;
  onPickFolder: () => void;
  onCheckVersions: () => void;
  onSaveServerUrl: (url: string) => Promise<string>;
  onClearServerUrl: () => Promise<void>;
};

const PathsSettings = ({
  outputDir,
  serverUrl,
  binaries,
  versions,
  checkingVersions,
  onPickFolder,
  onCheckVersions,
  onSaveServerUrl,
  onClearServerUrl,
}: PathsSettingsProps) => {
  const { t } = useAppSettings();
  const [isHovered, setIsHovered] = useState(false);
  const [draftServerUrl, setDraftServerUrl] = useState(serverUrl);
  const [serverFeedback, setServerFeedback] = useState<{
    type: "error" | "success" | "info";
    text: string;
  } | null>(null);
  const [savingServer, setSavingServer] = useState(false);

  useEffect(() => {
    setDraftServerUrl(serverUrl);
  }, [serverUrl]);

  const handleSaveServer = async () => {
    const trimmed = draftServerUrl.trim();
    if (!trimmed || !isValidHttpUrl(trimmed)) {
      setServerFeedback({ type: "error", text: t.settings.serverUrlInvalid });
      return;
    }

    setSavingServer(true);
    try {
      const normalized = await onSaveServerUrl(trimmed);
      setDraftServerUrl(normalized);
      setServerFeedback({ type: "success", text: t.settings.serverUrlSaved });
    } catch (err) {
      setServerFeedback({
        type: "error",
        text: err instanceof Error ? err.message : t.settings.serverUrlInvalid,
      });
    } finally {
      setSavingServer(false);
    }
  };

  const handleClearServer = async () => {
    setSavingServer(true);
    try {
      await onClearServerUrl();
      setDraftServerUrl("");
      setServerFeedback({ type: "info", text: t.settings.serverUrlCleared });
    } finally {
      setSavingServer(false);
    }
  };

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
      {/* Backend Server URL */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-sm font-medium text-slate-900 dark:text-[#F8FAFC]">
              {t.settings.serverUrl}
            </span>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              {t.settings.serverUrlDesc}
            </p>
          </div>
          <span
            dir="ltr"
            className={`rounded-full px-3 py-0.5 text-[11px] font-medium border ${
              serverUrl
                ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-500/30"
                : "bg-slate-100 text-slate-500 border-black/10 dark:bg-[#0F172A] dark:text-[#94A3B8] dark:border-[#1E293B]"
            }`}
          >
            {serverUrl || t.settings.serverUrlNotSet}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-3xl sm:rounded-full bg-white/80 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] p-1.5 ps-4">
          <input
            type="url"
            dir="ltr"
            value={draftServerUrl}
            onChange={(e) => {
              setDraftServerUrl(e.target.value);
              if (serverFeedback) setServerFeedback(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                void handleSaveServer();
              }
            }}
            placeholder={t.settings.serverUrlPlaceholder}
            className="flex-1 min-w-44 bg-transparent py-1 text-xs text-slate-800 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none"
          />
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={savingServer}
              onClick={() => void handleSaveServer()}
              className="rounded-full bg-slate-900 dark:bg-[#F1F5F9] px-4 py-1.5 text-xs font-medium text-white dark:text-[#0F172A] hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60 transition-colors cursor-pointer"
            >
              {t.settings.serverUrlSave}
            </button>
            <button
              type="button"
              disabled={savingServer || (!serverUrl && !draftServerUrl.trim())}
              onClick={() => void handleClearServer()}
              className="rounded-full bg-white dark:bg-[#1E293B] border border-black/10 dark:border-[#475569] px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#334155] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {t.settings.serverUrlClear}
            </button>
          </div>
        </div>

        {serverFeedback && (
          <p
            className={`text-xs ${
              serverFeedback.type === "error"
                ? "text-rose-600 dark:text-rose-400"
                : serverFeedback.type === "success"
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-slate-600 dark:text-[#94A3B8]"
            }`}
          >
            {serverFeedback.text}
          </p>
        )}

        <p className="text-[11px] leading-relaxed text-slate-500 dark:text-[#94A3B8]">
          {t.settings.serverUrlHttpsNote}
        </p>
      </div>

      <div className="flex flex-col gap-2 pt-4 border-t border-black/5 dark:border-[#1E293B]">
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
