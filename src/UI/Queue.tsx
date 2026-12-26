import { useAppSettings } from "../i18n";
import { isValidHttpUrl, useDownloads } from "../context/DownloadContext";
import type { DownloadOptions, FormatOption, QualityOption } from "../global";

const Queue = () => {
  const { t } = useAppSettings();
  const {
    queueUrl,
    setQueueUrl,
    queueQuality,
    setQueueQuality,
    queueFormat,
    setQueueFormat,
    queueInspecting,
    queueInspectedInfo,
    setQueueInspectedInfo,
    inspectQueueUrl,
    runningDownloads,
    history,
    enqueueDownloads,
    pauseDownload,
    resumeDownload,
    cancelDownload,
    openOutputFolder,
    showToast,
  } = useDownloads();

  const buildOptions = (
    fmt: FormatOption,
    qual: QualityOption,
  ): DownloadOptions =>
    fmt === "MP3"
      ? { mode: "audio", audioFormat: "mp3" }
      : {
          mode: "video",
          container: fmt === "MKV" ? "mkv" : "mp4",
          quality: qual === "Best" ? "best" : qual,
        };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setQueueUrl(text);
    } catch {
      showToast("Could not read clipboard", "error");
    }
  };

  const handleStart = (
    targetUrl = queueUrl,
    targetFormat: FormatOption = queueFormat,
    targetQuality: QualityOption = queueQuality,
  ) => {
    const cleanUrl = targetUrl.trim();
    if (!cleanUrl) {
      showToast("Please enter a URL first", "error");
      return;
    }
    if (!isValidHttpUrl(cleanUrl)) {
      showToast("Please enter a valid http/https URL", "error");
      return;
    }

    const title = queueInspectedInfo?.title || cleanUrl;
    enqueueDownloads([
      {
        title,
        url: cleanUrl,
        source: "queue",
        format: targetFormat,
        quality: targetQuality,
        options: buildOptions(targetFormat, targetQuality),
      },
    ]);
    showToast("Added to active downloads", "success");
  };

  return (
    <>
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
          {t.queue.title}
        </h1>

        <span className="inline-flex items-center gap-2 rounded-full bg-slate-50/65 dark:bg-[#111827] backdrop-blur-xs border border-black/10 dark:border-[#1F2937] px-4 py-1.5 text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
          <span
            className={`w-2 h-2 rounded-full ${
              runningDownloads.length > 0
                ? "bg-emerald-500 animate-pulse"
                : "bg-slate-400"
            }`}
          />
          {runningDownloads.length > 0
            ? `${t.queue.downloading} (${runningDownloads.length})`
            : t.queue.ready}
        </span>
      </header>

      <section className="rounded-full bg-slate-50/65 dark:bg-[#111827] backdrop-blur-xs border border-black/10 dark:border-[#1F2937] p-2 flex flex-wrap items-center gap-2 shadow-xs">
        <input
          type="url"
          value={queueUrl}
          onChange={(e) => setQueueUrl(e.target.value)}
          placeholder="https://www.youtube.com/watch?v=..."
          dir="ltr"
          className="flex-1 min-w-48 bg-transparent px-4 py-2 text-sm text-slate-800 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none"
        />

        <button
          type="button"
          onClick={handlePaste}
          className="rounded-full bg-white/75 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] px-4 py-2 text-xs font-medium text-slate-700 dark:text-[#F8FAFC] hover:bg-white dark:hover:bg-[#1E293B] transition-colors duration-200 cursor-pointer"
        >
          {t.queue.paste}
        </button>

        <button
          type="button"
          disabled={queueInspecting}
          onClick={inspectQueueUrl}
          className="rounded-full bg-white/75 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] px-4 py-2 text-xs font-medium text-slate-700 dark:text-[#F8FAFC] hover:bg-white dark:hover:bg-[#1E293B] disabled:opacity-60 transition-colors duration-200 cursor-pointer"
        >
          {queueInspecting ? "..." : t.queue.inspect}
        </button>

        <button
          type="button"
          onClick={() => handleStart()}
          className="rounded-full bg-slate-900 dark:bg-[#F1F5F9] px-6 py-2 text-sm font-medium text-white dark:text-[#0F172A] hover:bg-slate-800 dark:hover:bg-white transition-colors duration-200 cursor-pointer"
        >
          {t.queue.download}
        </button>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-full bg-slate-50/65 dark:bg-[#0F172A] backdrop-blur-xs border border-black/10 dark:border-[#1E293B] p-1">
            {(["Best", "1080p", "720p"] as const).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQueueQuality(q)}
                className={`rounded-full px-3.5 py-1 text-xs font-medium border transition-colors duration-200 cursor-pointer ${
                  queueQuality === q
                    ? "bg-slate-900 border-slate-900 text-white dark:bg-[#1E293B] dark:border-[#475569] dark:text-[#F8FAFC]"
                    : "border-transparent text-slate-600 hover:bg-white dark:text-[#94A3B8] dark:hover:bg-[#1E293B]/60"
                }`}
              >
                {q === "Best" ? t.queue.best : q}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-full bg-slate-50/65 dark:bg-[#0F172A] backdrop-blur-xs border border-black/10 dark:border-[#1E293B] p-1">
            {(["MP4", "MKV", "MP3"] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setQueueFormat(fmt)}
                className={`rounded-full px-3.5 py-1 text-xs font-medium border transition-colors duration-200 cursor-pointer ${
                  queueFormat === fmt
                    ? "bg-white border-black/10 text-slate-900 shadow-xs dark:bg-[#1E293B] dark:border-[#475569] dark:text-[#F8FAFC]"
                    : "border-transparent text-slate-600 hover:bg-white/70 dark:text-[#94A3B8] dark:hover:bg-[#1E293B]/60"
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={openOutputFolder}
          className="rounded-full bg-slate-50/65 dark:bg-[#111827] border border-black/10 dark:border-[#1F2937] px-4 py-1.5 text-xs font-medium text-slate-700 dark:text-[#F8FAFC] hover:bg-white dark:hover:bg-[#1E293B] transition-colors cursor-pointer"
        >
          {t.queue.openFolder}
        </button>
      </div>

      {queueInspectedInfo && (
        <section className="rounded-3xl bg-slate-50/65 dark:bg-[#111827] backdrop-blur-xs border border-black/10 dark:border-[#1F2937] p-4 flex items-center gap-4">
          {queueInspectedInfo.thumbnail ? (
            <img
              src={queueInspectedInfo.thumbnail}
              alt={queueInspectedInfo.title ?? "Thumbnail"}
              className="w-32 h-20 rounded-2xl object-cover border border-black/10 dark:border-[#1E293B] shrink-0"
            />
          ) : (
            <div className="w-32 h-20 rounded-2xl bg-slate-200/80 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] shrink-0 flex items-center justify-center text-xs text-slate-500 dark:text-[#94A3B8]">
              {t.queue.thumbnail}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC] truncate">
              {queueInspectedInfo.title}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/80 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] px-3 py-0.5 text-xs text-slate-600 dark:text-[#94A3B8]">
                {t.queue.duration}: {queueInspectedInfo.duration ?? "--:--"}
              </span>
              <span className="rounded-full bg-white/80 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] px-3 py-0.5 text-xs text-slate-600 dark:text-[#94A3B8]">
                {queueFormat} •{" "}
                {queueQuality === "Best" ? t.queue.best : queueQuality}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setQueueInspectedInfo(null)}
            className="rounded-full bg-white/75 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] px-3 py-1 text-xs text-slate-600 dark:text-[#94A3B8] hover:bg-white dark:hover:bg-[#1E293B] cursor-pointer"
          >
            {t.queue.hide}
          </button>
        </section>
      )}

      {/* Active Downloads List */}
      <section className="rounded-3xl bg-slate-50/65 dark:bg-[#111827] backdrop-blur-xs border border-black/10 dark:border-[#1F2937] p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
            {t.queue.activeTransfer}
          </h2>
          <span className="text-xs text-slate-500 dark:text-[#94A3B8]">
            {runningDownloads.length}
          </span>
        </div>

        {runningDownloads.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-[#94A3B8] py-3 text-center">
            {t.queue.ready}
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {runningDownloads.map((dl) => (
              <div
                key={dl.id}
                className="rounded-2xl bg-white/70 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] p-4 flex flex-col gap-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] truncate">
                      {dl.title}
                    </span>
                    <span className="rounded-full bg-slate-100 dark:bg-[#1E293B] px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:text-[#94A3B8] shrink-0">
                      {dl.format} • {dl.quality}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-[#94A3B8] shrink-0">
                    <span dir="ltr">{dl.percent}%</span>
                    <span dir="ltr">
                      {t.queue.speed}: {dl.speed}
                    </span>
                    <span dir="ltr">
                      {t.queue.eta}:{" "}
                      {dl.status === "paused" ? t.queue.paused : dl.eta}
                    </span>
                  </div>
                </div>

                <div className="w-full h-2 rounded-full bg-slate-200/80 dark:bg-[#1E293B] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-slate-900 dark:bg-emerald-500 transition-all duration-300"
                    style={{ width: `${dl.percent}%` }}
                  />
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      dl.status === "paused"
                        ? resumeDownload(dl.id)
                        : pauseDownload(dl.id)
                    }
                    className="rounded-full bg-white dark:bg-[#1E293B] border border-black/10 dark:border-[#475569] px-3.5 py-1 text-[11px] font-medium text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#334155] transition-colors cursor-pointer"
                  >
                    {dl.status === "paused" ? t.queue.resume : t.queue.pause}
                  </button>
                  <button
                    type="button"
                    onClick={() => cancelDownload(dl.id)}
                    className="rounded-full bg-white dark:bg-[#1E293B] border border-black/10 dark:border-[#475569] px-3.5 py-1 text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                  >
                    {t.queue.cancel}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Session History */}
      {history.length > 0 && (
        <section className="flex-1 rounded-3xl bg-slate-50/65 dark:bg-[#111827] backdrop-blur-xs border border-black/10 dark:border-[#1F2937] p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
              {t.queue.sessionHistory}
            </h2>
            <span className="text-xs text-slate-500 dark:text-[#94A3B8]">
              {t.queue.lastOps.replace("{n}", String(history.length))}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {history.map((item) => (
              <div
                key={item.id}
                className="rounded-full bg-white/70 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] px-4 py-2 flex items-center justify-between gap-3"
              >
                <p className="text-xs font-medium text-slate-800 dark:text-[#F8FAFC] truncate flex-1">
                  {item.title}
                </p>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="rounded-full bg-slate-100 dark:bg-[#1E293B] px-2.5 py-0.5 text-[11px] text-slate-600 dark:text-[#94A3B8]">
                    {item.format} • {item.quality}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      item.status === "Completed"
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                    }`}
                  >
                    {item.status === "Completed"
                      ? t.queue.completed
                      : t.queue.failed}
                  </span>
                  {item.url && (
                    <button
                      type="button"
                      onClick={() =>
                        handleStart(
                          item.url,
                          (item.format === "MKV" || item.format === "MP3"
                            ? item.format
                            : "MP4") as FormatOption,
                          (item.quality === "Best" || item.quality === "720p"
                            ? item.quality
                            : "1080p") as QualityOption,
                        )
                      }
                      className="rounded-full bg-white dark:bg-[#1E293B] border border-black/10 dark:border-[#475569] px-3 py-1 text-[11px] font-medium text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-900 hover:text-white dark:hover:bg-[#334155] transition-colors cursor-pointer"
                    >
                      {t.queue.retry}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
};

export default Queue;
