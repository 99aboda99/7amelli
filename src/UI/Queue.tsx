import { useState } from "react";
import { useAppSettings } from "../i18n";

type QualityOption = "Best" | "1080p" | "720p";
type FormatOption = "MP4" | "MKV" | "MP3";

type HistoryItem = {
  id: string;
  title: string;
  format: FormatOption;
  quality: QualityOption;
  status: "Completed" | "Failed";
};

const sampleHistory: HistoryItem[] = [
  {
    id: "1",
    title: "Building an Electron + React App from Scratch",
    format: "MP4",
    quality: "1080p",
    status: "Completed",
  },
  {
    id: "2",
    title: "Lo-Fi Beats for Coding & Focus (1 Hour)",
    format: "MP3",
    quality: "Best",
    status: "Completed",
  },
  {
    id: "3",
    title: "4K Nature Documentary — Mountain Timelapse",
    format: "MKV",
    quality: "1080p",
    status: "Failed",
  },
];

const Queue = () => {
  const { t } = useAppSettings();
  const [url, setUrl] = useState("");
  const [quality, setQuality] = useState<QualityOption>("1080p");
  const [format, setFormat] = useState<FormatOption>("MP4");
  const [saveFolder, setSaveFolder] = useState("Downloads");
  const [inspected, setInspected] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [progress, setProgress] = useState(64);

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setUrl(text);
    } catch {
      // Clipboard access may require focus/permission
    }
  };

  return (
    <>
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {t.queue.title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t.queue.subtitle}
          </p>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 px-4 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          {isDownloading
            ? isPaused
              ? t.queue.paused
              : t.queue.downloading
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
          onClick={() => setInspected(true)}
          className="rounded-full bg-white/75 dark:bg-slate-800/80 border border-black/10 dark:border-white/10 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 transition-colors duration-200 cursor-pointer"
        >
          {t.queue.inspect}
        </button>

        <button
          type="button"
          onClick={() => {
            setIsDownloading(true);
            setIsPaused(false);
          }}
          className="rounded-full bg-slate-900 dark:bg-white px-6 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors duration-200 cursor-pointer"
        >
          {t.queue.download}
        </button>
      </section>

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

        <button
          type="button"
          onClick={() =>
            setSaveFolder((prev) =>
              prev === "Downloads" ? "Videos/Hameli" : "Downloads",
            )
          }
          className="rounded-full bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 hover:bg-white dark:hover:bg-slate-800 px-4 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors duration-200 cursor-pointer"
        >
          {t.queue.saveTo}: {saveFolder}
        </button>
      </div>

      {inspected && (
        <section className="rounded-3xl bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 p-4 flex items-center gap-4">
          <div className="w-32 h-20 rounded-2xl bg-slate-200/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 shrink-0 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
            {t.queue.thumbnail}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {url.trim()
                ? url.trim()
                : "How to Build Clean Desktop UIs with Electron & Tailwind"}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-3 py-0.5 text-xs text-slate-600 dark:text-slate-300">
                {t.queue.duration}: 12:45
              </span>
              <span className="rounded-full bg-white/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-3 py-0.5 text-xs text-slate-600 dark:text-slate-300">
                {format} • {quality === "Best" ? t.queue.best : quality}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setInspected(false)}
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
            <span className="rounded-full bg-white/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:text-slate-200">
              {progress}%
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="rounded-full bg-white/70 dark:bg-slate-800/80 border border-black/5 dark:border-white/10 px-3 py-1">
              {t.queue.speed}: {isPaused ? "0 MB/s" : "4.8 MB/s"}
            </span>
            <span className="rounded-full bg-white/70 dark:bg-slate-800/80 border border-black/5 dark:border-white/10 px-3 py-1">
              {t.queue.eta}: {isPaused ? t.queue.paused : "00:18"}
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
            onClick={() => setIsPaused((p) => !p)}
            className="rounded-full bg-white/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-4 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            {isPaused ? t.queue.resume : t.queue.pause}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsDownloading(false);
              setProgress(0);
            }}
            className="rounded-full bg-white/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-4 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            {t.queue.cancel}
          </button>
          <button
            type="button"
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
            {t.queue.lastOps.replace("{n}", String(sampleHistory.length))}
          </span>
        </div>

        <div className="flex flex-col gap-2">
          {sampleHistory.map((item) => (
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
                    setIsDownloading(true);
                    setIsPaused(false);
                    setProgress(25);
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
