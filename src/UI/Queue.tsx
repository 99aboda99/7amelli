import { useEffect, useRef, useState } from "react";
import { useAppSettings } from "../i18n";
import { sampleHistory } from "../data/downloaded";
import type {
  DownloadOptions,
  FormatOption,
  HistoryItem,
  InspectUrlResult,
  QualityOption,
} from "../global";
import { handleDownloadButtonClick } from "./handlers/downloadHandlers";

const OUTPUT_DIR_KEY = "hamali.outputDir";

const Queue = () => {
  const { t } = useAppSettings();
  const [url, setUrl] = useState("");
  const [quality, setQuality] = useState<QualityOption>("1080p");
  const [format, setFormat] = useState<FormatOption>("MP4");

  const [inspecting, setInspecting] = useState(false);
  const [inspectedInfo, setInspectedInfo] = useState<InspectUrlResult | null>(
    null,
  );

  const [activeId, setActiveId] = useState<string | null>(null);
  const activeIdRef = useRef<string | null>(null);
  const activeMetaRef = useRef<{
    title: string;
    format: FormatOption;
    quality: QualityOption;
    url: string;
  } | null>(null);

  const [isPaused, setIsPaused] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [speed, setSpeed] = useState("--");
  const [eta, setEta] = useState("--");
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>(sampleHistory);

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

  useEffect(() => {
    const unsubscribe = window.hamali.onProgress((data) => {
      if (data.id !== activeIdRef.current) return;

      if (data.status === "downloading") {
        setProgress(Math.round(data.percent ?? 0));
        if (data.speed) setSpeed(data.speed);
        if (data.eta) setEta(data.eta);
      } else if (data.status === "done") {
        setProgress(100);
        setSpeed("--");
        setEta("--");
        setIsDownloading(false);
        setIsPaused(false);
        activeIdRef.current = null;
        setActiveId(null);

        const meta = activeMetaRef.current;
        if (meta) {
          setHistory((prev) => [
            {
              id: data.id,
              title: meta.title,
              format: meta.format,
              quality: meta.quality,
              status: "Completed",
            },
            ...prev.slice(0, 4),
          ]);
        }
      } else if (data.status === "error") {
        setIsDownloading(false);
        setIsPaused(false);
        setSpeed("--");
        setEta("--");
        setError(data.error ?? "Download failed");
        activeIdRef.current = null;
        setActiveId(null);

        const meta = activeMetaRef.current;
        if (meta) {
          setHistory((prev) => [
            {
              id: data.id,
              title: meta.title,
              format: meta.format,
              quality: meta.quality,
              status: "Failed",
            },
            ...prev.slice(0, 4),
          ]);
        }
      }
    });

    return unsubscribe;
  }, []);

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setUrl(text);
    } catch (err) {
      console.error("Cannot paste " + err);
    }
  };

  const handleInspect = async () => {
    const cleanUrl = url.trim();
    if (!cleanUrl) {
      setError("Please enter a URL first");
      return;
    }
    setError(null);
    setInspecting(true);
    try {
      const res = await window.hamali.inspectUrl(cleanUrl);
      if (!res.ok) {
        setError(res.error ?? "Failed to inspect link");
        setInspectedInfo(null);
        return;
      }
      setInspectedInfo(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to inspect link");
    } finally {
      setInspecting(false);
    }
  };

  const startTransfer = async (
    targetUrl: string,
    targetFormat = format,
    targetQuality = quality,
  ) => {
    const outputDir = localStorage.getItem(OUTPUT_DIR_KEY) ?? "";
    const title = inspectedInfo?.title || targetUrl.trim();

    await handleDownloadButtonClick({
      url: targetUrl,
      outputDir,
      options: buildOptions(targetFormat, targetQuality),
      startDownload: window.hamali.startDownload,
      setSubmitting,
      setError,
      onStart: (id) => {
        activeIdRef.current = id;
        activeMetaRef.current = {
          title,
          format: targetFormat,
          quality: targetQuality,
          url: targetUrl.trim(),
        };
        setActiveId(id);
        setProgress(0);
        setSpeed("--");
        setEta("--");
        setIsPaused(false);
        setIsDownloading(true);
      },
    });
  };

  const handlePauseToggle = async () => {
    if (!isPaused) {
      if (activeId) {
        await window.hamali.cancelDownload({ id: activeId });
      }
      activeIdRef.current = null;
      setActiveId(null);
      setIsPaused(true);
      setIsDownloading(false);
      setSpeed("--");
    } else if (activeMetaRef.current?.url) {
      await startTransfer(
        activeMetaRef.current.url,
        activeMetaRef.current.format,
        activeMetaRef.current.quality,
      );
    }
  };

  const handleCancel = async () => {
    setIsCancelling(true);
    try {
      if (activeId) {
        await window.hamali.cancelDownload({ id: activeId });
      }
      activeIdRef.current = null;
      setActiveId(null);
      setIsDownloading(false);
      setIsPaused(false);
      setProgress(0);
      setSpeed("--");
      setEta("--");
    } catch (err) {
      console.error("Failed to cancel the download " + err);
    } finally {
      setIsCancelling(false);
    }
  };

  const handleOpenFolder = async () => {
    const outputDir = localStorage.getItem(OUTPUT_DIR_KEY) ?? "";
    await window.hamali.openFolder(outputDir);
  };

  return (
    <>
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
          {t.queue.title}
        </h1>

        <span className="inline-flex items-center gap-2 rounded-full bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 px-4 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
          <span
            className={`w-2 h-2 rounded-full ${
              isDownloading ? "bg-sky-500 animate-pulse" : "bg-emerald-500"
            }`}
          />
          {isDownloading
            ? t.queue.downloading
            : isPaused
              ? t.queue.paused
              : t.queue.ready}
        </span>
      </header>

      <section className="rounded-full bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 p-2 flex flex-wrap items-center gap-2 shadow-xs">
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://www.youtube.com/watch?v=..."
          dir="ltr"
          className="flex-1 min-w-48 bg-transparent px-4 py-2 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none"
        />

        <button
          type="button"
          onClick={handlePaste}
          className="rounded-full bg-white/75 dark:bg-slate-800/80 border border-black/10 dark:border-white/10 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 transition-colors duration-200 cursor-pointer"
        >
          {t.queue.paste}
        </button>

        <button
          type="button"
          disabled={inspecting}
          onClick={handleInspect}
          className="rounded-full bg-white/75 dark:bg-slate-800/80 border border-black/10 dark:border-white/10 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-60 transition-colors duration-200 cursor-pointer"
        >
          {inspecting ? "..." : t.queue.inspect}
        </button>

        <button
          type="button"
          disabled={submitting}
          onClick={() => startTransfer(url)}
          className="rounded-full bg-slate-900 dark:bg-white px-6 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-60 transition-colors duration-200 cursor-pointer"
        >
          {t.queue.download}
        </button>
      </section>

      {error && (
        <div className="rounded-full bg-rose-50/90 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-500/30 px-4 py-2 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
          <span className="truncate">{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-rose-500 hover:text-rose-700 cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-full bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 p-1">
            {(["Best", "1080p", "720p"] as const).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuality(q)}
                className={`rounded-full px-3.5 py-1 text-xs font-medium transition-colors duration-200 cursor-pointer ${
                  quality === q
                    ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                    : "text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                {q === "Best" ? t.queue.best : q}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-full bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 p-1">
            {(["MP4", "MKV", "MP3"] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormat(fmt)}
                className={`rounded-full px-3.5 py-1 text-xs font-medium transition-colors duration-200 cursor-pointer ${
                  format === fmt
                    ? "bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white"
                    : "text-slate-600 hover:bg-white/70 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>
        </div>
      </div>

      {inspectedInfo && (
        <section className="rounded-3xl bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 p-4 flex items-center gap-4">
          {inspectedInfo.thumbnail ? (
            <img
              src={inspectedInfo.thumbnail}
              alt={inspectedInfo.title ?? "Thumbnail"}
              className="w-32 h-20 rounded-2xl object-cover border border-black/10 dark:border-white/10 shrink-0"
            />
          ) : (
            <div className="w-32 h-20 rounded-2xl bg-slate-200/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 shrink-0 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              {t.queue.thumbnail}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {inspectedInfo.title}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-3 py-0.5 text-xs text-slate-600 dark:text-slate-300">
                {t.queue.duration}: {inspectedInfo.duration ?? "--:--"}
              </span>
              <span className="rounded-full bg-white/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-3 py-0.5 text-xs text-slate-600 dark:text-slate-300">
                {format} • {quality === "Best" ? t.queue.best : quality}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setInspectedInfo(null)}
            className="rounded-full bg-white/75 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-3 py-1 text-xs text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
          >
            {t.queue.hide}
          </button>
        </section>
      )}

      <section className="rounded-3xl bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 p-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-slate-900 dark:text-white">
              {isDownloading
                ? t.queue.downloadingVideo
                : t.queue.activeTransfer}
            </span>
            <span className="px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:text-slate-200">
              {progress}%
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-slate-500 dark:text-slate-400">
            <span>
              {t.queue.speed}: {isPaused ? "--" : speed}
            </span>
            <span>
              {t.queue.eta}: {isPaused ? t.queue.paused : eta}
            </span>
          </div>
        </div>

        <div className="w-full h-2.5 rounded-full bg-white/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-slate-900 dark:bg-sky-400 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={!isDownloading && !isPaused}
            onClick={handlePauseToggle}
            className="rounded-full bg-white/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-4 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {isPaused ? t.queue.resume : t.queue.pause}
          </button>
          <button
            type="button"
            disabled={(!isDownloading && !isPaused) || isCancelling}
            onClick={handleCancel}
            className="rounded-full bg-white/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-4 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {t.queue.cancel}
          </button>
          <button
            type="button"
            onClick={handleOpenFolder}
            className="rounded-full bg-slate-900 dark:bg-white px-4 py-1.5 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors cursor-pointer"
          >
            {t.queue.openFolder}
          </button>
        </div>
      </section>

      <section className="flex-1 rounded-3xl bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            {t.queue.sessionHistory}
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {t.queue.lastOps.replace("{n}", String(history.length))}
          </span>
        </div>

        <div className="flex flex-col gap-2">
          {history.map((item) => (
            <div
              key={item.id}
              className="rounded-full bg-white/70 dark:bg-slate-800/70 border border-black/10 dark:border-white/10 px-4 py-2 flex items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                  {item.title}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="rounded-full bg-slate-100 dark:bg-slate-700 px-2.5 py-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                  {item.format} •{" "}
                  {item.quality === "Best" ? t.queue.best : item.quality}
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
                <button
                  type="button"
                  onClick={() => {
                    if (url.trim()) {
                      startTransfer(url, item.format, item.quality);
                    }
                  }}
                  className="rounded-full bg-white dark:bg-slate-700 border border-black/10 dark:border-white/10 px-3 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-900 hover:text-white dark:hover:bg-white dark:hover:text-slate-900 transition-colors cursor-pointer"
                >
                  {t.queue.retry}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
};

export default Queue;
