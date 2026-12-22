import { useState } from "react";
import { useAppSettings } from "../i18n";

type PlaylistItem = {
  id: number;
  title: string;
  duration: string;
  selected: boolean;
};

const initialItems: PlaylistItem[] = [
  {
    id: 1,
    title: "01. Introduction & Project Setup",
    duration: "08:12",
    selected: true,
  },
  {
    id: 2,
    title: "02. Designing the Glassmorphic Sidebar",
    duration: "14:30",
    selected: true,
  },
  {
    id: 3,
    title: "03. Integrating yt-dlp in Electron",
    duration: "19:05",
    selected: false,
  },
  {
    id: 4,
    title: "04. Handling Playlists & Concurrency",
    duration: "11:48",
    selected: false,
  },
];

const Playlists = () => {
  const { t } = useAppSettings();
  const [playlistUrl, setPlaylistUrl] = useState("");
  const [items, setItems] = useState<PlaylistItem[]>(initialItems);
  const [rangeFrom, setRangeFrom] = useState("1");
  const [rangeTo, setRangeTo] = useState("4");
  const [quality, setQuality] = useState("1080p");
  const [format, setFormat] = useState("MP4");
  const [template, setTemplate] = useState("%(playlist_index)s - %(title)s");
  const [concurrent, setConcurrent] = useState<1 | 2 | 3>(2);
  const [skipFailed, setSkipFailed] = useState(true);
  const [isFinished, setIsFinished] = useState(false);

  const selectedCount = items.filter((i) => i.selected).length;

  const setAll = (selected: boolean) => {
    setItems((prev) => prev.map((item) => ({ ...item, selected })));
  };

  const applyRange = () => {
    const from = Number(rangeFrom) || 1;
    const to = Number(rangeTo) || items.length;
    setItems((prev) =>
      prev.map((item) => ({
        ...item,
        selected: item.id >= from && item.id <= to,
      })),
    );
  };

  const toggleItem = (id: number) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, selected: !item.selected } : item,
      ),
    );
  };

  return isFinished ? (
    <>
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {t.playlists.title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t.playlists.subtitle}
          </p>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 px-4 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
          <span className="w-2 h-2 rounded-full bg-sky-500" />
          {t.playlists.selectedCount
            .replace("{a}", String(selectedCount))
            .replace("{b}", String(items.length))}
        </span>
      </header>

      <section className="rounded-full bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 p-2 flex flex-wrap items-center gap-2 shadow-xs">
        <input
          type="url"
          value={playlistUrl}
          onChange={(e) => setPlaylistUrl(e.target.value)}
          placeholder="https://www.youtube.com/playlist?list=..."
          dir="ltr"
          className="flex-1 min-w-52 bg-transparent px-4 py-2 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none"
        />

        <button
          type="button"
          className="rounded-full bg-white/75 dark:bg-slate-800/80 border border-black/10 dark:border-white/10 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
        >
          {t.playlists.fetch}
        </button>

        <button
          type="button"
          className="rounded-full bg-slate-900 dark:bg-white px-6 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors cursor-pointer"
        >
          {t.playlists.downloadSelected.replace("{n}", String(selectedCount))}
        </button>
      </section>

      <section className="rounded-3xl bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Playlist quality"
            value={quality}
            onChange={(e) => setQuality(e.target.value)}
            className="rounded-full bg-white/75 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 outline-none cursor-pointer"
          >
            <option value="Best">{t.playlists.bestQuality}</option>
            <option value="1080p">1080p HD</option>
            <option value="720p">720p</option>
          </select>

          <select
            aria-label="Playlist format"
            value={format}
            onChange={(e) => setFormat(e.target.value)}
            className="rounded-full bg-white/75 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 outline-none cursor-pointer"
          >
            <option value="MP4">MP4</option>
            <option value="MKV">MKV</option>
            <option value="MP3">MP3</option>
          </select>

          <div className="flex-1 min-w-56 flex items-center gap-2 rounded-full bg-white/75 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-3.5 py-1">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
              {t.playlists.template}
            </span>
            <input
              type="text"
              dir="ltr"
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              className="w-full bg-transparent text-xs text-slate-800 dark:text-slate-100 outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-black/5 dark:border-white/10">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {t.playlists.concurrent}
            </span>
            <div className="flex items-center gap-1 rounded-full bg-white/60 dark:bg-slate-800/70 border border-black/10 dark:border-white/10 p-1">
              {([1, 2, 3] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setConcurrent(n)}
                  className={`rounded-full px-3 py-0.5 text-xs font-medium transition-colors cursor-pointer ${
                    concurrent === n
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                      : "text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSkipFailed((prev) => !prev)}
            className={`rounded-full px-4 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
              skipFailed
                ? "bg-white border-black/10 text-slate-900 shadow-xs dark:bg-slate-800 dark:border-white/15 dark:text-white"
                : "bg-slate-50/50 border-transparent text-slate-500 hover:bg-white dark:bg-slate-800/40 dark:text-slate-400 dark:hover:bg-slate-800"
            }`}
          >
            {t.playlists.skipFailed}{" "}
            {skipFailed ? t.playlists.on : t.playlists.off}
          </button>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAll(true)}
            className="rounded-full bg-slate-50/65 dark:bg-slate-900/65 border border-black/10 dark:border-white/10 hover:bg-white dark:hover:bg-slate-800 px-4 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {t.playlists.selectAll}
          </button>
          <button
            type="button"
            onClick={() => setAll(false)}
            className="rounded-full bg-slate-50/65 dark:bg-slate-900/65 border border-black/10 dark:border-white/10 hover:bg-white dark:hover:bg-slate-800 px-4 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {t.playlists.deselectAll}
          </button>
        </div>

        <div className="flex items-center gap-1.5 rounded-full bg-slate-50/65 dark:bg-slate-900/65 border border-black/10 dark:border-white/10 px-3 py-1">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {t.playlists.range}
          </span>
          <input
            type="number"
            min={1}
            value={rangeFrom}
            onChange={(e) => setRangeFrom(e.target.value)}
            className="w-12 rounded-full bg-white/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-2 py-0.5 text-xs text-center text-slate-800 dark:text-slate-100 outline-none"
          />
          <span className="text-xs text-slate-400">-</span>
          <input
            type="number"
            min={1}
            value={rangeTo}
            onChange={(e) => setRangeTo(e.target.value)}
            className="w-12 rounded-full bg-white/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 px-2 py-0.5 text-xs text-center text-slate-800 dark:text-slate-100 outline-none"
          />
          <button
            type="button"
            onClick={applyRange}
            className="rounded-full bg-slate-900 dark:bg-white px-3 py-0.5 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 cursor-pointer"
          >
            {t.playlists.apply}
          </button>
        </div>
      </div>

      <section className="flex-1 rounded-3xl bg-slate-50/65 dark:bg-slate-900/65 backdrop-blur-xs border border-black/10 dark:border-white/10 p-4 flex flex-col gap-2 overflow-y-auto">
        {items.map((item) => (
          <label
            key={item.id}
            className={`rounded-full px-4 py-2.5 flex items-center justify-between gap-3 border transition-colors cursor-pointer ${
              item.selected
                ? "bg-white/90 border-black/10 shadow-xs dark:bg-slate-800 dark:border-white/15"
                : "bg-white/40 border-transparent hover:bg-white/70 dark:bg-slate-800/40 dark:hover:bg-slate-800/70"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <input
                type="checkbox"
                checked={item.selected}
                onChange={() => toggleItem(item.id)}
                className="w-4 h-4 accent-slate-900 dark:accent-sky-400 rounded-full cursor-pointer"
              />
              <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                {item.title}
              </span>
            </div>
            <span className="rounded-full bg-slate-100 dark:bg-slate-700 px-2.5 py-0.5 text-[11px] text-slate-600 dark:text-slate-300 shrink-0">
              {item.duration}
            </span>
          </label>
        ))}
      </section>
    </>
  ) : (
    <div className="flex w-full h-dvh">
      <p className="my-auto mx-auto text-3xl font-bold">Comming Soon</p>
    </div>
  );
};

export default Playlists;
