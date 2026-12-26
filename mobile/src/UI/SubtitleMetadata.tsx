import { useState } from "react";
import { useAppSettings } from "../i18n";

const SubtitleMetadata = () => {
  const { t } = useAppSettings();
  const [subtitlesEnabled, setSubtitlesEnabled] = useState(true);
  const [languages, setLanguages] = useState("ar,en");
  const [subSource, setSubSource] = useState<"manual" | "auto" | "both">(
    "manual",
  );
  const [subOutput, setSubOutput] = useState<"embed" | "srt">("embed");

  const [metaTitle, setMetaTitle] = useState(true);
  const [metaChannel, setMetaChannel] = useState(true);
  const [metaDate, setMetaDate] = useState(true);
  const [metaDescription, setMetaDescription] = useState(false);
  const [metaThumbnail, setMetaThumbnail] = useState(true);

  const [cleanFilenames, setCleanFilenames] = useState(true);
  const [isFinished, setIsFinished] = useState(false);

  return isFinished ? (
    <>
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {t.subs.title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t.subs.subtitle}
          </p>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 px-4 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
          <span
            className={`w-2 h-2 rounded-full ${
              subtitlesEnabled ? "bg-emerald-500" : "bg-slate-400"
            }`}
          />
          {subtitlesEnabled
            ? t.subs.subsBadgeOn.replace("{langs}", languages || "auto")
            : t.subs.subsBadgeOff}
        </span>
      </header>

      <section className="rounded-3xl bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t.subs.subtitlesTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.subs.subtitlesDesc}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSubtitlesEnabled((v) => !v)}
            className={`rounded-full px-4 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
              subtitlesEnabled
                ? "bg-slate-900 border-slate-900 text-white dark:bg-white dark:border-white dark:text-slate-900"
                : "bg-white/70 border-black/10 text-slate-600 hover:bg-white dark:bg-slate-800 dark:border-white/10 dark:text-slate-300"
            }`}
          >
            {subtitlesEnabled ? t.subs.enabled : t.subs.disabled}
          </button>
        </div>

        <div
          className={`flex flex-col gap-3 transition-opacity ${
            subtitlesEnabled ? "opacity-100" : "opacity-45 pointer-events-none"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {t.subs.preferredLangs}
            </span>
            <input
              type="text"
              dir="ltr"
              value={languages}
              onChange={(e) => setLanguages(e.target.value)}
              placeholder="ar,en"
              className="w-56 rounded-full bg-white/75 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-4 py-1.5 text-xs text-slate-800 dark:text-slate-100 outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {t.subs.subSource}
            </span>
            <div className="flex items-center gap-1 rounded-full bg-white/60 dark:bg-slate-800/70 border border-black/10 dark:border-white/10 p-1">
              {(
                [
                  { id: "manual", label: t.subs.manualOnly },
                  { id: "auto", label: t.subs.autoGen },
                  { id: "both", label: t.subs.manualAndAuto },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSubSource(opt.id)}
                  className={`rounded-full px-3.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    subSource === opt.id
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                      : "text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {t.subs.outputMode}
            </span>
            <div className="flex items-center gap-1 rounded-full bg-white/60 dark:bg-slate-800/70 border border-black/10 dark:border-white/10 p-1">
              <button
                type="button"
                onClick={() => setSubOutput("embed")}
                className={`rounded-full px-4 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  subOutput === "embed"
                    ? "bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white"
                    : "text-slate-600 hover:bg-white/70 dark:text-slate-300"
                }`}
              >
                {t.subs.embedInVideo}
              </button>
              <button
                type="button"
                onClick={() => setSubOutput("srt")}
                className={`rounded-full px-4 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  subOutput === "srt"
                    ? "bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white"
                    : "text-slate-600 hover:bg-white/70 dark:text-slate-300"
                }`}
              >
                {t.subs.separateSrt}
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-3xl bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 p-5 flex flex-col gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            {t.subs.metadataTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.subs.metadataDesc}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            {
              label: t.subs.fields.title,
              active: metaTitle,
              toggle: () => setMetaTitle((v) => !v),
            },
            {
              label: t.subs.fields.channel,
              active: metaChannel,
              toggle: () => setMetaChannel((v) => !v),
            },
            {
              label: t.subs.fields.date,
              active: metaDate,
              toggle: () => setMetaDate((v) => !v),
            },
            {
              label: t.subs.fields.description,
              active: metaDescription,
              toggle: () => setMetaDescription((v) => !v),
            },
            {
              label: t.subs.fields.thumbnail,
              active: metaThumbnail,
              toggle: () => setMetaThumbnail((v) => !v),
            },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.toggle}
              className={`rounded-full px-4 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                item.active
                  ? "bg-white border-black/10 text-slate-900 shadow-xs dark:bg-slate-800 dark:border-white/15 dark:text-white"
                  : "bg-slate-50/50 border-transparent text-slate-500 hover:bg-white hover:border-black/10 dark:bg-slate-800/40 dark:text-slate-400 dark:hover:bg-slate-800"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-3xl bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            {t.subs.cleanupTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.subs.cleanupDesc}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCleanFilenames((v) => !v)}
          className={`rounded-full px-4 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
            cleanFilenames
              ? "bg-slate-900 border-slate-900 text-white dark:bg-white dark:border-white dark:text-slate-900"
              : "bg-white/70 border-black/10 text-slate-600 hover:bg-white dark:bg-slate-800 dark:border-white/10 dark:text-slate-300"
          }`}
        >
          {cleanFilenames ? t.subs.enabled : t.subs.disabled}
        </button>
      </section>
    </>
  ) : (
    <div className="flex w-full h-dvh">
      <p className="my-auto mx-auto text-3xl font-bold">Comming Soon</p>
    </div>
  );
};

export default SubtitleMetadata;
