import { useState } from "react";
import { useAppSettings } from "../i18n";
import { finished } from "node:stream";

const audioFormats = ["MP3", "M4A/AAC", "OPUS", "WAV"] as const;
const bitrates = ["128k", "192k", "320k"] as const;

const AudioExtract = () => {
  const { t } = useAppSettings();
  const [sourceUrl, setSourceUrl] = useState("");
  const [audioFormat, setAudioFormat] =
    useState<(typeof audioFormats)[number]>("MP3");
  const [bitrate, setBitrate] = useState<(typeof bitrates)[number]>("320k");
  const [normalizeLoudness, setNormalizeLoudness] = useState(true);
  const [enableTrim, setEnableTrim] = useState(false);
  const [startTime, setStartTime] = useState("00:00");
  const [endTime, setEndTime] = useState("03:30");
  const [isFinished, setIsFinished] = useState(false);

  const isLossless = audioFormat === "WAV";

  return isFinished ? (
    <>
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {t.audio.title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t.audio.subtitle}
          </p>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 px-4 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
          <span className="w-2 h-2 rounded-full bg-violet-500" />
          {audioFormat} {isLossless ? t.audio.lossless : bitrate}
        </span>
      </header>

      <section className="rounded-full bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 p-2 flex flex-wrap items-center gap-2 shadow-xs">
        <input
          type="url"
          value={sourceUrl}
          onChange={(e) => setSourceUrl(e.target.value)}
          placeholder={t.audio.placeholder}
          className="flex-1 min-w-52 bg-transparent px-4 py-2 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none"
        />

        <button
          type="button"
          className="rounded-full bg-white/75 dark:bg-slate-800/80 border border-black/10 dark:border-white/10 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 transition-colors duration-200 cursor-pointer"
        >
          {t.audio.browseFile}
        </button>

        <button
          type="button"
          className="rounded-full bg-slate-900 dark:bg-white px-6 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors duration-200 cursor-pointer"
        >
          {t.audio.extractBtn}
        </button>
      </section>

      <section className="rounded-3xl bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {t.audio.formatCodec}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {audioFormats.map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setAudioFormat(fmt)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium border transition-colors duration-200 cursor-pointer ${
                  audioFormat === fmt
                    ? "bg-slate-900 border-slate-900 text-white dark:bg-white dark:border-white dark:text-slate-900"
                    : "bg-white/60 border-black/10 text-slate-700 hover:bg-white dark:bg-slate-800 dark:border-white/10 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {t.audio.bitrate}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {bitrates.map((rate) => (
              <button
                key={rate}
                type="button"
                disabled={isLossless}
                onClick={() => setBitrate(rate)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium border transition-colors duration-200 ${
                  isLossless
                    ? "bg-slate-100/60 border-black/5 text-slate-400 dark:bg-slate-800/40 dark:border-white/5 dark:text-slate-600 cursor-not-allowed"
                    : bitrate === rate
                      ? "bg-white border-black/10 text-slate-900 shadow-xs dark:bg-slate-700 dark:border-white/15 dark:text-white cursor-pointer"
                      : "bg-slate-50/50 border-transparent text-slate-600 hover:bg-white hover:border-black/10 dark:bg-slate-800/50 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                }`}
              >
                {rate}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-black/5 dark:border-white/10">
          <div>
            <p className="text-xs font-medium text-slate-800 dark:text-slate-100">
              {t.audio.normalizeTitle}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t.audio.normalizeDesc}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setNormalizeLoudness((v) => !v)}
            className={`rounded-full px-4 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
              normalizeLoudness
                ? "bg-slate-900 border-slate-900 text-white dark:bg-white dark:border-white dark:text-slate-900"
                : "bg-white/70 border-black/10 text-slate-600 hover:bg-white dark:bg-slate-800 dark:border-white/10 dark:text-slate-300"
            }`}
          >
            {normalizeLoudness ? t.audio.enabled : t.audio.disabled}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-black/5 dark:border-white/10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setEnableTrim((v) => !v)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                enableTrim
                  ? "bg-white border-black/10 text-slate-900 shadow-xs dark:bg-slate-800 dark:border-white/15 dark:text-white"
                  : "bg-slate-50/50 border-transparent text-slate-600 hover:bg-white hover:border-black/10 dark:bg-slate-800/50 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              {t.audio.trimToggle}{" "}
              {enableTrim ? t.playlists.on : t.playlists.off}
            </button>
          </div>

          <div
            className={`flex items-center gap-2 transition-opacity ${
              enableTrim ? "opacity-100" : "opacity-40 pointer-events-none"
            }`}
          >
            <div className="flex items-center gap-1.5 rounded-full bg-white/75 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-3 py-1">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {t.audio.start}
              </span>
              <input
                type="text"
                dir="ltr"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                placeholder="00:00"
                className="w-14 bg-transparent text-xs text-center text-slate-800 dark:text-slate-100 outline-none"
              />
            </div>
            <span className="text-xs text-slate-400">{t.audio.to}</span>
            <div className="flex items-center gap-1.5 rounded-full bg-white/75 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-3 py-1">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {t.audio.end}
              </span>
              <input
                type="text"
                dir="ltr"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                placeholder="03:30"
                className="w-14 bg-transparent text-xs text-center text-slate-800 dark:text-slate-100 outline-none"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="flex-1 rounded-3xl bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 p-6 flex flex-col items-center justify-center text-center gap-3">
        <div className="w-12 h-12 rounded-full bg-white/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 flex items-center justify-center text-slate-500 dark:text-slate-300">
          <svg
            className="w-6 h-6"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
          </svg>
        </div>
        <h2 className="text-base font-medium text-slate-800 dark:text-slate-100">
          {t.audio.readyTitle}
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm">
          {enableTrim
            ? t.audio.readyTrimDesc
                .replace("{start}", startTime)
                .replace("{end}", endTime)
                .replace("{fmt}", audioFormat)
            : t.audio.readyFullDesc
                .replace("{fmt}", audioFormat)
                .replace("{rate}", isLossless ? "" : ` (${bitrate})`)}
        </p>
      </section>
    </>
  ) : (
    <div className="flex w-full h-dvh">
      <p className="my-auto mx-auto text-3xl font-bold">Comming Soon</p>
    </div>
  );
};

export default AudioExtract;
