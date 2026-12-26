import { useAppSettings } from "../i18n";
import {
  useDownloads,
  type AudioBitrateUI,
  type AudioFormatUI,
} from "../context/DownloadContext";

const audioFormats: AudioFormatUI[] = ["MP3", "M4A/AAC", "OPUS", "WAV"];
const bitrates: AudioBitrateUI[] = ["128k", "192k", "320k"];

const AudioExtract = () => {
  const { t } = useAppSettings();
  const {
    audioSource,
    setAudioSource,
    setAudioIsLocalFile,
    audioFormat,
    setAudioFormat,
    audioBitrate,
    setAudioBitrate,
    audioNormalize,
    setAudioNormalize,
    audioEnableTrim,
    setAudioEnableTrim,
    audioStartTime,
    setAudioStartTime,
    audioEndTime,
    setAudioEndTime,
    pickAudioFile,
    startAudioExtract,
    runningDownloads,
  } = useDownloads();

  const isLossless = audioFormat === "WAV";
  const activeAudioTasks = runningDownloads.filter((d) => d.source === "audio");

  return (
    <>
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            {t.audio.title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-[#94A3B8]">
            {t.audio.subtitle}
          </p>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full bg-slate-50/65 dark:bg-[#111827] backdrop-blur-xs border border-black/10 dark:border-[#1F2937] px-4 py-1.5 text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          {audioFormat} {isLossless ? t.audio.lossless : audioBitrate}
        </span>
      </header>

      <section className="rounded-3xl sm:rounded-full bg-slate-50/65 dark:bg-[#111827] backdrop-blur-xs border border-black/10 dark:border-[#1F2937] p-2 flex flex-wrap items-center gap-2 shadow-xs">
        <input
          type="text"
          dir="ltr"
          value={audioSource}
          onChange={(e) => {
            setAudioSource(e.target.value);
            setAudioIsLocalFile(false);
          }}
          placeholder={t.audio.placeholder}
          className="flex-1 min-w-52 bg-transparent px-4 py-2 text-sm text-slate-800 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none"
        />

        <button
          type="button"
          onClick={pickAudioFile}
          className="rounded-full bg-white/75 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] px-4 py-2 text-xs font-medium text-slate-700 dark:text-[#F8FAFC] hover:bg-white dark:hover:bg-[#1E293B] transition-colors duration-200 cursor-pointer"
        >
          {t.audio.browseFile}
        </button>

        <button
          type="button"
          onClick={startAudioExtract}
          className="rounded-full bg-slate-900 dark:bg-[#F1F5F9] px-6 py-2 text-sm font-medium text-white dark:text-[#0F172A] hover:bg-slate-800 dark:hover:bg-white transition-colors duration-200 cursor-pointer"
        >
          {t.audio.extractBtn}
        </button>
      </section>

      <section className="rounded-3xl bg-slate-50/65 dark:bg-[#111827] backdrop-blur-xs border border-black/10 dark:border-[#1F2937] p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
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
                    ? "bg-slate-900 border-slate-900 text-white dark:bg-[#1E293B] dark:border-[#475569] dark:text-[#F8FAFC]"
                    : "bg-white/60 border-black/10 text-slate-700 hover:bg-white dark:bg-[#0F172A] dark:border-[#1E293B] dark:text-[#94A3B8] dark:hover:bg-[#1E293B]/60"
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
            {t.audio.bitrate}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {bitrates.map((rate) => (
              <button
                key={rate}
                type="button"
                disabled={isLossless}
                onClick={() => setAudioBitrate(rate)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium border transition-colors duration-200 ${
                  isLossless
                    ? "bg-slate-100/60 border-black/5 text-slate-400 dark:bg-[#0F172A]/40 dark:border-[#1E293B]/50 dark:text-slate-600 cursor-not-allowed"
                    : audioBitrate === rate
                      ? "bg-white border-black/10 text-slate-900 shadow-xs dark:bg-[#1E293B] dark:border-[#475569] dark:text-[#F8FAFC] cursor-pointer"
                      : "bg-slate-50/50 border-transparent text-slate-600 hover:bg-white hover:border-black/10 dark:bg-[#0F172A] dark:border-[#1E293B] dark:text-[#94A3B8] dark:hover:bg-[#1E293B]/60 cursor-pointer"
                }`}
              >
                {rate}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-black/5 dark:border-[#1E293B]">
          <div>
            <p className="text-xs font-medium text-slate-800 dark:text-[#F8FAFC]">
              {t.audio.normalizeTitle}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
              {t.audio.normalizeDesc}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAudioNormalize((v) => !v)}
            className={`rounded-full px-4 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
              audioNormalize
                ? "bg-slate-900 border-slate-900 text-white dark:bg-[#1E293B] dark:border-[#475569] dark:text-[#F8FAFC]"
                : "bg-white/70 border-black/10 text-slate-600 hover:bg-white dark:bg-[#0F172A] dark:border-[#1E293B] dark:text-[#94A3B8]"
            }`}
          >
            {audioNormalize ? t.audio.enabled : t.audio.disabled}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-black/5 dark:border-[#1E293B]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setAudioEnableTrim((v) => !v)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                audioEnableTrim
                  ? "bg-white border-black/10 text-slate-900 shadow-xs dark:bg-[#1E293B] dark:border-[#475569] dark:text-[#F8FAFC]"
                  : "bg-slate-50/50 border-transparent text-slate-600 hover:bg-white hover:border-black/10 dark:bg-[#0F172A] dark:border-[#1E293B] dark:text-[#94A3B8]"
              }`}
            >
              {t.audio.trimToggle}{" "}
              {audioEnableTrim ? t.playlists.on : t.playlists.off}
            </button>
          </div>

          <div
            className={`flex items-center gap-2 transition-opacity ${
              audioEnableTrim ? "opacity-100" : "opacity-40 pointer-events-none"
            }`}
          >
            <div className="flex items-center gap-1.5 rounded-full bg-white/75 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] px-3 py-1">
              <span className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                {t.audio.start}
              </span>
              <input
                type="text"
                dir="ltr"
                value={audioStartTime}
                onChange={(e) => setAudioStartTime(e.target.value)}
                placeholder="00:00"
                className="w-14 bg-transparent text-xs text-center text-slate-800 dark:text-[#F8FAFC] outline-none"
              />
            </div>
            <span className="text-xs text-slate-400">{t.audio.to}</span>
            <div className="flex items-center gap-1.5 rounded-full bg-white/75 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] px-3 py-1">
              <span className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                {t.audio.end}
              </span>
              <input
                type="text"
                dir="ltr"
                value={audioEndTime}
                onChange={(e) => setAudioEndTime(e.target.value)}
                placeholder="03:30"
                className="w-14 bg-transparent text-xs text-center text-slate-800 dark:text-[#F8FAFC] outline-none"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="flex-1 rounded-3xl bg-slate-50/65 dark:bg-[#111827] backdrop-blur-xs border border-black/10 dark:border-[#1F2937] p-6 flex flex-col items-center justify-center text-center gap-3">
        {activeAudioTasks.length > 0 ? (
          <div className="w-full flex flex-col gap-2.5 text-start">
            {activeAudioTasks.map((task) => (
              <div
                key={task.id}
                className="rounded-2xl bg-white/75 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] p-3.5 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-800 dark:text-[#F8FAFC] truncate">
                    {task.title}
                  </p>
                  <span className="text-xs text-slate-500 dark:text-[#94A3B8]">
                    {task.percent}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-200/80 dark:bg-[#1E293B] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${task.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="w-12 h-12 rounded-full bg-white/80 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] flex items-center justify-center text-slate-500 dark:text-[#94A3B8]">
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
            <h2 className="text-base font-medium text-slate-800 dark:text-[#F8FAFC]">
              {t.audio.readyTitle}
            </h2>
            <p className="text-sm text-slate-500 dark:text-[#94A3B8] max-w-sm">
              {audioEnableTrim
                ? t.audio.readyTrimDesc
                    .replace("{start}", audioStartTime)
                    .replace("{end}", audioEndTime)
                    .replace("{fmt}", audioFormat)
                : t.audio.readyFullDesc
                    .replace("{fmt}", audioFormat)
                    .replace("{rate}", isLossless ? "" : ` (${audioBitrate})`)}
            </p>
          </>
        )}
      </section>
    </>
  );
};

export default AudioExtract;
