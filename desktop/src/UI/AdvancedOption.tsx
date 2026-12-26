import { useState } from "react";
import { useAppSettings } from "../i18n";

const AdvancedOption = () => {
  const { t } = useAppSettings();
  const [extraArgs, setExtraArgs] = useState(
    "--no-mtime --sponsorblock-remove all",
  );
  const [proxy, setProxy] = useState("");
  const [rateLimit, setRateLimit] = useState("");
  const [userAgent, setUserAgent] = useState("");
  const [retries, setRetries] = useState("5");
  const [cookiesPath, setCookiesPath] = useState("");
  const [archivePath, setArchivePath] = useState("");
  const [isFinished, setIsFinished] = useState(false);

  const commandParts = [
    "yt-dlp",
    proxy.trim() ? `--proxy "${proxy.trim()}"` : "",
    rateLimit.trim() ? `--limit-rate ${rateLimit.trim()}` : "",
    userAgent.trim() ? `--user-agent "${userAgent.trim()}"` : "",
    retries.trim() ? `--retries ${retries.trim()}` : "",
    cookiesPath.trim() ? `--cookies "${cookiesPath.trim()}"` : "",
    archivePath.trim() ? `--download-archive "${archivePath.trim()}"` : "",
    extraArgs.trim(),
    "<URL>",
  ].filter(Boolean);

  return isFinished ? (
    <>
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {t.advanced.title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t.advanced.subtitle}
          </p>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full bg-amber-50/90 dark:bg-amber-950/60 border border-amber-300/60 dark:border-amber-500/30 px-4 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300">
          {t.advanced.powerUser}
        </span>
      </header>

      <section className="rounded-full bg-amber-50/80 dark:bg-amber-950/50 backdrop-blur-xs border border-amber-300/60 dark:border-amber-500/30 px-5 py-2.5 flex items-center gap-3 text-xs text-amber-900 dark:text-amber-200">
        <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
        <span>{t.advanced.warning}</span>
      </section>

      <section className="rounded-3xl bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 p-5 flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-800 dark:text-slate-100">
            {t.advanced.extraArgs}
          </label>
          <input
            type="text"
            dir="ltr"
            value={extraArgs}
            onChange={(e) => setExtraArgs(e.target.value)}
            placeholder="--no-mtime --geo-bypass"
            className="w-full rounded-full bg-white/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-4 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {t.advanced.preview}
          </span>
          <div
            dir="ltr"
            className="rounded-2xl bg-slate-900 dark:bg-slate-950 text-slate-100 border border-transparent dark:border-white/10 px-4 py-3 text-xs font-mono overflow-x-auto whitespace-nowrap text-left"
          >
            {commandParts.join(" ")}
          </div>
        </div>
      </section>

      <section className="rounded-3xl bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 p-5 flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          {t.advanced.networkTitle}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {t.advanced.proxy}
            </label>
            <input
              type="text"
              dir="ltr"
              value={proxy}
              onChange={(e) => setProxy(e.target.value)}
              placeholder="http://127.0.0.1:8080"
              className="rounded-full bg-white/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-4 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {t.advanced.rateLimit}
            </label>
            <input
              type="text"
              dir="ltr"
              value={rateLimit}
              onChange={(e) => setRateLimit(e.target.value)}
              placeholder="e.g. 5M or 500K"
              className="rounded-full bg-white/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-4 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {t.advanced.userAgent}
            </label>
            <input
              type="text"
              dir="ltr"
              value={userAgent}
              onChange={(e) => setUserAgent(e.target.value)}
              placeholder="Custom User-Agent header"
              className="rounded-full bg-white/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-4 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {t.advanced.retries}
            </label>
            <input
              type="number"
              min={0}
              max={50}
              value={retries}
              onChange={(e) => setRetries(e.target.value)}
              className="rounded-full bg-white/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-4 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none"
            />
          </div>
        </div>
      </section>

      <section className="rounded-3xl bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 p-5 flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          {t.advanced.authTitle}
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {t.advanced.cookiesLabel}
          </span>
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <input
              type="text"
              dir="ltr"
              value={cookiesPath}
              onChange={(e) => setCookiesPath(e.target.value)}
              placeholder={t.advanced.cookiesPlaceholder}
              className="flex-1 rounded-full bg-white/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-4 py-1.5 text-xs text-slate-800 dark:text-slate-100 outline-none"
            />
            <button
              type="button"
              onClick={() => setCookiesPath("C:/Users/Downloads/cookies.txt")}
              className="rounded-full bg-white dark:bg-slate-800 border border-black/10 dark:border-white/10 px-4 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-900 hover:text-white dark:hover:bg-white dark:hover:text-slate-900 transition-colors cursor-pointer"
            >
              {t.advanced.browse}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {t.advanced.archiveLabel}
          </span>
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <input
              type="text"
              dir="ltr"
              value={archivePath}
              onChange={(e) => setArchivePath(e.target.value)}
              placeholder={t.advanced.archivePlaceholder}
              className="flex-1 rounded-full bg-white/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-4 py-1.5 text-xs text-slate-800 dark:text-slate-100 outline-none"
            />
            <button
              type="button"
              onClick={() => setArchivePath("C:/Users/Downloads/archive.txt")}
              className="rounded-full bg-white dark:bg-slate-800 border border-black/10 dark:border-white/10 px-4 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-900 hover:text-white dark:hover:bg-white dark:hover:text-slate-900 transition-colors cursor-pointer"
            >
              {t.advanced.browse}
            </button>
          </div>
        </div>
      </section>
    </>
  ) : (
    <div className="flex w-full h-dvh">
      <p className="my-auto mx-auto text-3xl font-bold">Comming Soon</p>
    </div>
  );
};

export default AdvancedOption;
