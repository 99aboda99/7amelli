import type { ActiveDownload } from "../../context/DownloadContext";
import { useAppSettings } from "../../i18n";

type SidebarDownloadsPanelProps = {
  downloads: ActiveDownload[];
  isExpanded: boolean;
  onOpenQueue: () => void;
  onCancel: (id: string) => void;
};

export const SidebarDownloadsPanel = ({
  downloads,
  isExpanded,
  onOpenQueue,
  onCancel,
}: SidebarDownloadsPanelProps) => {
  const { t } = useAppSettings();

  if (downloads.length === 0) return null;

  return (
    <div className="mt-auto pt-2 border-t border-black/5 dark:border-[#1E293B] flex flex-col gap-2 overflow-y-auto">
      {isExpanded ? (
        downloads.slice(0, 4).map((dl) => (
          <div
            key={dl.id}
            onClick={onOpenQueue}
            className="rounded-2xl bg-white/75 dark:bg-[#0F172A]/90 border border-black/10 dark:border-[#1E293B] p-2.5 flex flex-col gap-1.5 cursor-pointer hover:bg-white dark:hover:bg-[#1E293B]/70 transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-slate-800 dark:text-[#F8FAFC] truncate">
                {dl.title}
              </p>
              <button
                type="button"
                aria-label="Cancel download"
                onClick={(e) => {
                  e.stopPropagation();
                  onCancel(dl.id);
                }}
                className="text-[10px] text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-200/80 dark:bg-[#1E293B] overflow-hidden">
              <div
                className="h-full rounded-full bg-slate-700 dark:bg-slate-300 transition-all duration-300"
                style={{ width: `${dl.percent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-[#94A3B8]">
              <span>
                {dl.status === "queued"
                  ? "Queued"
                  : dl.status === "paused"
                    ? t.queue.paused
                    : `${dl.percent}%`}
              </span>
              <span dir="ltr">{dl.speed}</span>
            </div>
          </div>
        ))
      ) : (
        <button
          type="button"
          onClick={onOpenQueue}
          title={`${downloads.length} active download(s)`}
          className="w-10 h-10 mx-auto rounded-full bg-slate-700/10 border border-slate-700/20 dark:bg-slate-700/15 dark:border-slate-700/40 flex items-center justify-center text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          {downloads[0]?.percent ?? 0}%
        </button>
      )}
    </div>
  );
};
