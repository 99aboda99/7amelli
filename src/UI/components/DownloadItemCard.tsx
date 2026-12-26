import type { ActiveDownload } from "../../context/DownloadContext";
import { useAppSettings } from "../../i18n";

type DownloadItemCardProps = {
  download: ActiveDownload;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onCancel: (id: string) => void;
};

export const DownloadItemCard = ({
  download,
  onPause,
  onResume,
  onCancel,
}: DownloadItemCardProps) => {
  const { t } = useAppSettings();

  return (
    <div className="rounded-2xl bg-white/70 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] p-4 flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] truncate">
            {download.title}
          </span>
          <span className="rounded-full bg-slate-100 dark:bg-[#1E293B] px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:text-[#94A3B8] shrink-0">
            {download.format} • {download.quality}
          </span>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-[#94A3B8] shrink-0">
          <span dir="ltr">{download.percent}%</span>
          <span dir="ltr">
            {t.queue.speed}: {download.speed}
          </span>
          <span dir="ltr">
            {t.queue.eta}:{" "}
            {download.status === "paused" ? t.queue.paused : download.eta}
          </span>
        </div>
      </div>

      <div className="w-full h-2 rounded-full bg-slate-200/80 dark:bg-[#1E293B] overflow-hidden">
        <div
          className="h-full rounded-full bg-slate-900 dark:bg-slate-200 transition-all duration-300"
          style={{ width: `${download.percent}%` }}
        />
      </div>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() =>
            download.status === "paused"
              ? onResume(download.id)
              : onPause(download.id)
          }
          className="rounded-full bg-white dark:bg-[#1E293B] border border-black/10 dark:border-[#475569] px-3.5 py-1 text-[11px] font-medium text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#334155] transition-colors cursor-pointer"
        >
          {download.status === "paused" ? t.queue.resume : t.queue.pause}
        </button>
        <button
          type="button"
          onClick={() => onCancel(download.id)}
          className="rounded-full bg-white dark:bg-[#1E293B] border border-black/10 dark:border-[#475569] px-3.5 py-1 text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
        >
          {t.queue.cancel}
        </button>
      </div>
    </div>
  );
};
