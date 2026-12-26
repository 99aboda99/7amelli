import { useAppSettings } from "../i18n";
import { useDownloads } from "../context/DownloadContext";
import type { FormatOption, QualityOption } from "../global";

const Playlists = () => {
  const { t } = useAppSettings();
  const {
    playlistUrl,
    setPlaylistUrl,
    playlistTitle,
    playlistItems,
    setPlaylistItems,
    playlistFetching,
    playlistQuality,
    setPlaylistQuality,
    playlistFormat,
    setPlaylistFormat,
    playlistTemplate,
    setPlaylistTemplate,
    playlistConcurrent,
    setPlaylistConcurrent,
    playlistSkipFailed,
    setPlaylistSkipFailed,
    rangeFrom,
    setRangeFrom,
    rangeTo,
    setRangeTo,
    fetchPlaylist,
    downloadSelectedPlaylist,
    showToast,
  } = useDownloads();

  const selectedCount = playlistItems.filter((i) => i.selected).length;

  const setAll = (selected: boolean) => {
    setPlaylistItems((prev) => prev.map((item) => ({ ...item, selected })));
  };

  const applyRange = () => {
    if (playlistItems.length === 0) {
      showToast("Fetch a playlist first", "error");
      return;
    }
    const from = Number(rangeFrom);
    const to = Number(rangeTo);
    if (
      !Number.isInteger(from) ||
      !Number.isInteger(to) ||
      from < 1 ||
      to < from ||
      from > playlistItems.length
    ) {
      showToast("Enter a valid range (From <= To)", "error");
      return;
    }
    setPlaylistItems((prev) =>
      prev.map((item) => ({
        ...item,
        selected: item.index >= from && item.index <= to,
      })),
    );
  };

  const toggleItem = (index: number) => {
    setPlaylistItems((prev) =>
      prev.map((item) =>
        item.index === index ? { ...item, selected: !item.selected } : item,
      ),
    );
  };

  return (
    <>
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            {playlistTitle ? `${t.playlists.title} — ${playlistTitle}` : t.playlists.title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-[#94A3B8]">
            {t.playlists.subtitle}
          </p>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full bg-slate-50/65 dark:bg-[#111827] backdrop-blur-xs border border-black/10 dark:border-[#1F2937] px-4 py-1.5 text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
          <span className="w-2 h-2 rounded-full bg-sky-500" />
          {t.playlists.selectedCount
            .replace("{a}", String(selectedCount))
            .replace("{b}", String(playlistItems.length))}
        </span>
      </header>

      <section className="rounded-3xl sm:rounded-full bg-slate-50/65 dark:bg-[#111827] backdrop-blur-xs border border-black/10 dark:border-[#1F2937] p-2 flex flex-wrap items-center gap-2 shadow-xs">
        <input
          type="url"
          value={playlistUrl}
          onChange={(e) => setPlaylistUrl(e.target.value)}
          placeholder="https://www.youtube.com/playlist?list=..."
          dir="ltr"
          className="flex-1 min-w-52 bg-transparent px-4 py-2 text-sm text-slate-800 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none"
        />

        <button
          type="button"
          disabled={playlistFetching}
          onClick={fetchPlaylist}
          className="inline-flex items-center gap-2 rounded-full bg-white/75 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] px-4 py-2 text-xs font-medium text-slate-700 dark:text-[#F8FAFC] hover:bg-white dark:hover:bg-[#1E293B] disabled:opacity-60 transition-colors cursor-pointer"
        >
          {playlistFetching && (
            <span className="w-3 h-3 rounded-full border-2 border-current border-t-transparent animate-spin" />
          )}
          {t.playlists.fetch}
        </button>

        <button
          type="button"
          onClick={downloadSelectedPlaylist}
          className="rounded-full bg-slate-900 dark:bg-[#F1F5F9] px-6 py-2 text-sm font-medium text-white dark:text-[#0F172A] hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer"
        >
          {t.playlists.downloadSelected.replace("{n}", String(selectedCount))}
        </button>
      </section>

      <section className="rounded-3xl bg-slate-50/65 dark:bg-[#111827] backdrop-blur-xs border border-black/10 dark:border-[#1F2937] p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Playlist quality"
            value={playlistQuality}
            onChange={(e) =>
              setPlaylistQuality(e.target.value as QualityOption)
            }
            className="rounded-full bg-white/75 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-[#F8FAFC] outline-none cursor-pointer"
          >
            <option value="Best">{t.playlists.bestQuality}</option>
            <option value="1080p">1080p HD</option>
            <option value="720p">720p</option>
            <option value="480p">480p</option>
            <option value="360p">360p</option>
            <option value="240p">240p</option>
            <option value="144p">144p</option>
          </select>

          <select
            aria-label="Playlist format"
            value={playlistFormat}
            onChange={(e) => setPlaylistFormat(e.target.value as FormatOption)}
            className="rounded-full bg-white/75 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-[#F8FAFC] outline-none cursor-pointer"
          >
            <option value="MP4">MP4</option>
            <option value="MKV">MKV</option>
            <option value="MP3">MP3</option>
          </select>

          <div className="flex-1 min-w-56 flex items-center gap-2 rounded-full bg-white/75 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] px-3.5 py-1">
            <span className="text-[11px] text-slate-500 dark:text-[#94A3B8] shrink-0">
              {t.playlists.template}
            </span>
            <input
              type="text"
              dir="ltr"
              value={playlistTemplate}
              onChange={(e) => setPlaylistTemplate(e.target.value)}
              className="w-full bg-transparent text-xs text-slate-800 dark:text-[#F8FAFC] outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-black/5 dark:border-[#1E293B]">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
              {t.playlists.concurrent}
            </span>
            <div className="flex items-center gap-1 rounded-full bg-white/60 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] p-1">
              {([1, 2, 3] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setPlaylistConcurrent(n)}
                  className={`rounded-full px-3 py-0.5 text-xs font-medium border transition-colors cursor-pointer ${
                    playlistConcurrent === n
                      ? "bg-slate-900 border-slate-900 text-white dark:bg-[#1E293B] dark:border-[#475569] dark:text-[#F8FAFC]"
                      : "border-transparent text-slate-600 hover:bg-white dark:text-[#94A3B8] dark:hover:bg-[#1E293B]/60"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPlaylistSkipFailed((prev) => !prev)}
            className={`rounded-full px-4 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
              playlistSkipFailed
                ? "bg-white border-black/10 text-slate-900 shadow-xs dark:bg-[#1E293B] dark:border-[#475569] dark:text-[#F8FAFC]"
                : "bg-slate-50/50 border-transparent text-slate-500 hover:bg-white dark:bg-[#0F172A] dark:border-[#1E293B] dark:text-[#94A3B8]"
            }`}
          >
            {t.playlists.skipFailed}{" "}
            {playlistSkipFailed ? t.playlists.on : t.playlists.off}
          </button>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAll(true)}
            className="rounded-full bg-slate-50/65 dark:bg-[#111827] border border-black/10 dark:border-[#1F2937] hover:bg-white dark:hover:bg-[#1E293B] px-4 py-1.5 text-xs font-medium text-slate-700 dark:text-[#F8FAFC] cursor-pointer"
          >
            {t.playlists.selectAll}
          </button>
          <button
            type="button"
            onClick={() => setAll(false)}
            className="rounded-full bg-slate-50/65 dark:bg-[#111827] border border-black/10 dark:border-[#1F2937] hover:bg-white dark:hover:bg-[#1E293B] px-4 py-1.5 text-xs font-medium text-slate-700 dark:text-[#F8FAFC] cursor-pointer"
          >
            {t.playlists.deselectAll}
          </button>
        </div>

        <div className="flex items-center gap-1.5 rounded-full bg-slate-50/65 dark:bg-[#111827] border border-black/10 dark:border-[#1F2937] px-3 py-1">
          <span className="text-xs text-slate-500 dark:text-[#94A3B8]">
            {t.playlists.range}
          </span>
          <input
            type="number"
            min={1}
            value={rangeFrom}
            onChange={(e) => setRangeFrom(e.target.value)}
            className="w-12 rounded-full bg-white/80 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] px-2 py-0.5 text-xs text-center text-slate-800 dark:text-[#F8FAFC] outline-none"
          />
          <span className="text-xs text-slate-400">-</span>
          <input
            type="number"
            min={1}
            value={rangeTo}
            onChange={(e) => setRangeTo(e.target.value)}
            className="w-12 rounded-full bg-white/80 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] px-2 py-0.5 text-xs text-center text-slate-800 dark:text-[#F8FAFC] outline-none"
          />
          <button
            type="button"
            onClick={applyRange}
            className="rounded-full bg-slate-900 dark:bg-[#F1F5F9] px-3 py-0.5 text-xs font-medium text-white dark:text-[#0F172A] hover:bg-slate-800 dark:hover:bg-white cursor-pointer"
          >
            {t.playlists.apply}
          </button>
        </div>
      </div>

      <section className="flex-1 rounded-3xl bg-slate-50/65 dark:bg-[#111827] backdrop-blur-xs border border-black/10 dark:border-[#1F2937] p-4 flex flex-col gap-2 overflow-y-auto">
        {playlistItems.length === 0 ? (
          <div className="my-auto py-10 flex flex-col items-center justify-center text-center gap-2">
            <p className="text-sm font-medium text-slate-700 dark:text-[#F8FAFC]">
              {t.playlists.fetch}
            </p>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] max-w-sm">
              {t.playlists.subtitle}
            </p>
          </div>
        ) : (
          playlistItems.map((item) => (
            <label
              key={`${item.index}-${item.id}`}
              className={`rounded-full px-4 py-2 flex items-center justify-between gap-3 border transition-colors cursor-pointer ${
                item.selected
                  ? "bg-white/90 border-black/10 shadow-xs dark:bg-[#1E293B] dark:border-[#475569]"
                  : "bg-white/40 border-transparent hover:bg-white/70 dark:bg-[#0F172A]/60 dark:hover:bg-[#1E293B]/60"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <input
                  type="checkbox"
                  checked={item.selected}
                  onChange={() => toggleItem(item.index)}
                  className="w-4 h-4 accent-slate-900 dark:accent-emerald-500 rounded-full cursor-pointer shrink-0"
                />
                {item.thumbnail && (
                  <img
                    src={item.thumbnail}
                    alt=""
                    className="w-11 h-7 rounded-lg object-cover border border-black/10 dark:border-[#1E293B] shrink-0"
                  />
                )}
                <span className="text-[11px] font-semibold text-slate-400 dark:text-[#94A3B8] shrink-0">
                  #{item.index}
                </span>
                <span className="text-xs font-medium text-slate-800 dark:text-[#F8FAFC] truncate">
                  {item.title}
                </span>
              </div>
              <span className="rounded-full bg-slate-100 dark:bg-[#0F172A] px-2.5 py-0.5 text-[11px] text-slate-600 dark:text-[#94A3B8] shrink-0">
                {item.duration}
              </span>
            </label>
          ))
        )}
      </section>
    </>
  );
};

export default Playlists;
