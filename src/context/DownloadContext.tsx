import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  DownloadOptions,
  FormatOption,
  HistoryItem,
  InspectUrlResult,
  PlaylistVideoItem,
  QualityOption,
} from "../global";

const OUTPUT_DIR_KEY = "hamali.outputDir";

export type AudioFormatUI = "MP3" | "M4A/AAC" | "OPUS" | "WAV";
export type AudioBitrateUI = "128k" | "192k" | "320k";

export type ActiveDownload = {
  id: string;
  title: string;
  url: string;
  source: "queue" | "playlist" | "audio";
  format: string;
  quality: string;
  status: "queued" | "downloading" | "paused" | "done" | "error";
  percent: number;
  speed: string;
  eta: string;
  error?: string;
  options: DownloadOptions;
  outputDir: string;
};

export type ToastMessage = {
  id: string;
  message: string;
  type: "error" | "success" | "info";
};

export function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function parseTimeToSeconds(value: string): number | null {
  const clean = value.trim();
  if (!/^\d{1,2}:\d{2}(:\d{2})?$/.test(clean)) return null;
  const parts = clean.split(":").map(Number);
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return null;
  if (parts.length === 2) {
    const [m, s] = parts;
    if (s >= 60) return null;
    return m * 60 + s;
  }
  const [h, m, s] = parts;
  if (m >= 60 || s >= 60) return null;
  return h * 3600 + m * 60 + s;
}

type EnqueueItemInput = {
  title: string;
  url: string;
  source: ActiveDownload["source"];
  format: string;
  quality: string;
  options: DownloadOptions;
};

type DownloadContextValue = {
  // Active downloads & history
  downloads: ActiveDownload[];
  runningDownloads: ActiveDownload[];
  history: HistoryItem[];
  enqueueDownloads: (items: EnqueueItemInput[], maxConcurrency?: number) => void;
  pauseDownload: (id: string) => Promise<void>;
  resumeDownload: (id: string) => Promise<void>;
  cancelDownload: (id: string) => Promise<void>;
  openOutputFolder: () => Promise<void>;

  // Toast
  toast: ToastMessage | null;
  showToast: (message: string, type?: ToastMessage["type"]) => void;
  dismissToast: () => void;

  // Queue page state
  queueUrl: string;
  setQueueUrl: (v: string) => void;
  queueQuality: QualityOption;
  setQueueQuality: (v: QualityOption) => void;
  queueFormat: FormatOption;
  setQueueFormat: (v: FormatOption) => void;
  queueInspecting: boolean;
  queueInspectedInfo: InspectUrlResult | null;
  setQueueInspectedInfo: (v: InspectUrlResult | null) => void;
  inspectQueueUrl: () => Promise<void>;

  // Playlists page state
  playlistUrl: string;
  setPlaylistUrl: (v: string) => void;
  playlistTitle: string;
  playlistItems: PlaylistVideoItem[];
  setPlaylistItems: React.Dispatch<React.SetStateAction<PlaylistVideoItem[]>>;
  playlistFetching: boolean;
  playlistQuality: QualityOption;
  setPlaylistQuality: (v: QualityOption) => void;
  playlistFormat: FormatOption;
  setPlaylistFormat: (v: FormatOption) => void;
  playlistTemplate: string;
  setPlaylistTemplate: (v: string) => void;
  playlistConcurrent: 1 | 2 | 3;
  setPlaylistConcurrent: (v: 1 | 2 | 3) => void;
  playlistSkipFailed: boolean;
  setPlaylistSkipFailed: React.Dispatch<React.SetStateAction<boolean>>;
  rangeFrom: string;
  setRangeFrom: (v: string) => void;
  rangeTo: string;
  setRangeTo: (v: string) => void;
  fetchPlaylist: () => Promise<void>;
  downloadSelectedPlaylist: () => void;

  // Audio Extract page state
  audioSource: string;
  setAudioSource: (v: string) => void;
  audioIsLocalFile: boolean;
  setAudioIsLocalFile: (v: boolean) => void;
  audioFormat: AudioFormatUI;
  setAudioFormat: (v: AudioFormatUI) => void;
  audioBitrate: AudioBitrateUI;
  setAudioBitrate: (v: AudioBitrateUI) => void;
  audioNormalize: boolean;
  setAudioNormalize: React.Dispatch<React.SetStateAction<boolean>>;
  audioEnableTrim: boolean;
  setAudioEnableTrim: React.Dispatch<React.SetStateAction<boolean>>;
  audioStartTime: string;
  setAudioStartTime: (v: string) => void;
  audioEndTime: string;
  setAudioEndTime: (v: string) => void;
  pickAudioFile: () => Promise<void>;
  startAudioExtract: () => void;
};

const DownloadContext = createContext<DownloadContextValue | null>(null);

export const DownloadProvider = ({ children }: { children: ReactNode }) => {
  const [downloads, setDownloads] = useState<ActiveDownload[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [maxConcurrency, setMaxConcurrency] = useState<number>(2);

  // Toast state
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (message: string, type: ToastMessage["type"] = "info") => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToast({ id: crypto.randomUUID(), message, type });
      toastTimerRef.current = setTimeout(() => {
        setToast(null);
      }, 3800);
    },
    [],
  );

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(null);
  }, []);

  // Queue state
  const [queueUrl, setQueueUrl] = useState("");
  const [queueQuality, setQueueQuality] = useState<QualityOption>("1080p");
  const [queueFormat, setQueueFormat] = useState<FormatOption>("MP4");
  const [queueInspecting, setQueueInspecting] = useState(false);
  const [queueInspectedInfo, setQueueInspectedInfo] =
    useState<InspectUrlResult | null>(null);

  // Playlist state
  const [playlistUrl, setPlaylistUrl] = useState("");
  const [playlistTitle, setPlaylistTitle] = useState("");
  const [playlistItems, setPlaylistItems] = useState<PlaylistVideoItem[]>([]);
  const [playlistFetching, setPlaylistFetching] = useState(false);
  const [playlistQuality, setPlaylistQuality] =
    useState<QualityOption>("1080p");
  const [playlistFormat, setPlaylistFormat] = useState<FormatOption>("MP4");
  const [playlistTemplate, setPlaylistTemplate] = useState(
    "%(playlist_index)s - %(title)s",
  );
  const [playlistConcurrent, setPlaylistConcurrent] = useState<1 | 2 | 3>(2);
  const [playlistSkipFailed, setPlaylistSkipFailed] = useState(true);
  const [rangeFrom, setRangeFrom] = useState("1");
  const [rangeTo, setRangeTo] = useState("1");

  // Audio Extract state
  const [audioSource, setAudioSource] = useState("");
  const [audioIsLocalFile, setAudioIsLocalFile] = useState(false);
  const [audioFormat, setAudioFormat] = useState<AudioFormatUI>("MP3");
  const [audioBitrate, setAudioBitrate] = useState<AudioBitrateUI>("320k");
  const [audioNormalize, setAudioNormalize] = useState(true);
  const [audioEnableTrim, setAudioEnableTrim] = useState(false);
  const [audioStartTime, setAudioStartTime] = useState("00:00");
  const [audioEndTime, setAudioEndTime] = useState("03:30");

  const downloadsRef = useRef<ActiveDownload[]>(downloads);
  downloadsRef.current = downloads;

  const launchItem = useCallback(
    async (item: ActiveDownload) => {
      try {
        const res = await window.hamali.startDownload({
          id: item.id,
          url: item.url,
          outputDir: item.outputDir,
          options: item.options,
        });
        if (!res.ok) {
          setDownloads((prev) =>
            prev.map((d) =>
              d.id === item.id
                ? { ...d, status: "error", error: res.error ?? "Failed" }
                : d,
            ),
          );
          showToast(res.error ?? "Failed to start download", "error");
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to start download";
        setDownloads((prev) =>
          prev.map((d) =>
            d.id === item.id ? { ...d, status: "error", error: msg } : d,
          ),
        );
        showToast(msg, "error");
      }
    },
    [showToast],
  );

  // Concurrency pump: whenever downloads or maxConcurrency changes, start queued items up to limit
  useEffect(() => {
    const activeCount = downloads.filter(
      (d) => d.status === "downloading",
    ).length;
    if (activeCount >= maxConcurrency) return;

    const queuedItems = downloads.filter((d) => d.status === "queued");
    if (queuedItems.length === 0) return;

    const toStart = queuedItems.slice(0, maxConcurrency - activeCount);
    const startIds = new Set(toStart.map((d) => d.id));

    setDownloads((prev) =>
      prev.map((d) =>
        startIds.has(d.id) ? { ...d, status: "downloading" } : d,
      ),
    );

    toStart.forEach((item) => {
      void launchItem(item);
    });
  }, [downloads, maxConcurrency, launchItem]);

  // Global IPC progress listener (lives across all page switches)
  useEffect(() => {
    const unsubscribe = window.hamali.onProgress((data) => {
      setDownloads((prev) => {
        const target = prev.find((d) => d.id === data.id);
        if (!target) return prev;

        if (data.status === "downloading") {
          return prev.map((d) =>
            d.id === data.id
              ? {
                  ...d,
                  status: "downloading",
                  percent: Math.round(data.percent ?? d.percent),
                  speed: data.speed ?? d.speed,
                  eta: data.eta ?? d.eta,
                }
              : d,
          );
        }

        if (data.status === "done") {
          setHistory((h) => [
            {
              id: target.id,
              title: target.title,
              url: target.url,
              format: target.format,
              quality: target.quality,
              status: "Completed",
            },
            ...h.filter((item) => item.id !== target.id).slice(0, 7),
          ]);
          return prev.filter((d) => d.id !== data.id);
        }

        if (data.status === "error") {
          // Ignore error triggered by user pause/cancel
          if (target.status === "paused") return prev;
          setHistory((h) => [
            {
              id: target.id,
              title: target.title,
              url: target.url,
              format: target.format,
              quality: target.quality,
              status: "Failed",
            },
            ...h.filter((item) => item.id !== target.id).slice(0, 7),
          ]);
          showToast(data.error || `Failed: ${target.title}`, "error");
          return prev.filter((d) => d.id !== data.id);
        }

        return prev;
      });
    });

    return unsubscribe;
  }, [showToast]);

  const enqueueDownloads = useCallback(
    (items: EnqueueItemInput[], concurrency?: number) => {
      if (concurrency) setMaxConcurrency(concurrency);
      const outputDir = localStorage.getItem(OUTPUT_DIR_KEY) ?? "";

      const newDownloads: ActiveDownload[] = items.map((item) => ({
        id: crypto.randomUUID(),
        title: item.title,
        url: item.url,
        source: item.source,
        format: item.format,
        quality: item.quality,
        status: "queued",
        percent: 0,
        speed: "--",
        eta: "--",
        options: item.options,
        outputDir,
      }));

      setDownloads((prev) => [...prev, ...newDownloads]);
    },
    [],
  );

  const pauseDownload = useCallback(async (id: string) => {
    setDownloads((prev) =>
      prev.map((d) =>
        d.id === id ? { ...d, status: "paused", speed: "--" } : d,
      ),
    );
    await window.hamali.cancelDownload({ id });
  }, []);

  const resumeDownload = useCallback(async (id: string) => {
    setDownloads((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status: "queued" } : d)),
    );
  }, []);

  const cancelDownload = useCallback(async (id: string) => {
    setDownloads((prev) => prev.filter((d) => d.id !== id));
    await window.hamali.cancelDownload({ id });
  }, []);

  const openOutputFolder = useCallback(async () => {
    const outputDir = localStorage.getItem(OUTPUT_DIR_KEY) ?? "";
    await window.hamali.openFolder(outputDir);
  }, []);

  const inspectQueueUrl = useCallback(async () => {
    const cleanUrl = queueUrl.trim();
    if (!cleanUrl) {
      showToast("Please enter a URL first", "error");
      return;
    }
    if (!isValidHttpUrl(cleanUrl)) {
      showToast("Please enter a valid http/https URL", "error");
      return;
    }

    setQueueInspecting(true);
    try {
      const res = await window.hamali.inspectUrl(cleanUrl);
      if (!res.ok) {
        showToast(res.error ?? "Failed to inspect link", "error");
        setQueueInspectedInfo(null);
        return;
      }
      setQueueInspectedInfo(res);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to inspect link",
        "error",
      );
    } finally {
      setQueueInspecting(false);
    }
  }, [queueUrl, showToast]);

  const fetchPlaylist = useCallback(async () => {
    const cleanUrl = playlistUrl.trim();
    if (!cleanUrl) {
      showToast("Please enter a playlist URL first", "error");
      return;
    }
    if (!isValidHttpUrl(cleanUrl)) {
      showToast("Please enter a valid playlist URL", "error");
      return;
    }

    setPlaylistFetching(true);
    try {
      const res = await window.hamali.inspectPlaylist(cleanUrl);
      if (!res.ok || !res.entries) {
        showToast(res.error ?? "Failed to fetch playlist", "error");
        return;
      }
      const mapped: PlaylistVideoItem[] = res.entries.map((entry) => ({
        ...entry,
        selected: true,
      }));
      setPlaylistTitle(res.title ?? "Playlist");
      setPlaylistItems(mapped);
      setRangeFrom("1");
      setRangeTo(String(mapped.length));
      showToast(`Loaded ${mapped.length} videos`, "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to fetch playlist",
        "error",
      );
    } finally {
      setPlaylistFetching(false);
    }
  }, [playlistUrl, showToast]);

  const downloadSelectedPlaylist = useCallback(() => {
    const selected = playlistItems.filter((item) => item.selected);
    if (selected.length === 0) {
      showToast("Select at least one video from the playlist", "error");
      return;
    }

    const baseTemplate =
      playlistTemplate.trim() || "%(playlist_index)s - %(title)s";

    const toQueue: EnqueueItemInput[] = selected.map((item) => {
      const resolvedTemplate = baseTemplate.replace(
        /%\(playlist_index\)s/g,
        String(item.index).padStart(2, "0"),
      );
      const options: DownloadOptions =
        playlistFormat === "MP3"
          ? {
              mode: "audio",
              audioFormat: "mp3",
              playlist: false,
              outputTemplate: `${resolvedTemplate}.%(ext)s`,
            }
          : {
              mode: "video",
              container: playlistFormat === "MKV" ? "mkv" : "mp4",
              quality: playlistQuality === "Best" ? "best" : playlistQuality,
              playlist: false,
              outputTemplate: `${resolvedTemplate}.%(ext)s`,
            };

      return {
        title: `${item.index}. ${item.title}`,
        url: item.url,
        source: "playlist",
        format: playlistFormat,
        quality: playlistQuality,
        options,
      };
    });

    enqueueDownloads(toQueue, playlistConcurrent);
    showToast(`Queued ${selected.length} playlist video(s)`, "success");
  }, [
    playlistItems,
    playlistTemplate,
    playlistFormat,
    playlistQuality,
    playlistConcurrent,
    enqueueDownloads,
    showToast,
  ]);

  const pickAudioFile = useCallback(async () => {
    const picked = await window.hamali.pickFile();
    if (picked) {
      setAudioSource(picked);
      setAudioIsLocalFile(true);
    }
  }, []);

  const startAudioExtract = useCallback(() => {
    const cleanSource = audioSource.trim();
    if (!cleanSource) {
      showToast("Please paste a YouTube URL or pick a local file", "error");
      return;
    }

    if (!audioIsLocalFile && !isValidHttpUrl(cleanSource)) {
      showToast("Please enter a valid URL or choose a local file", "error");
      return;
    }

    if (audioEnableTrim) {
      const startSec = parseTimeToSeconds(audioStartTime);
      const endSec = parseTimeToSeconds(audioEndTime);
      if (startSec === null || endSec === null) {
        showToast("Use valid MM:SS or HH:MM:SS time format", "error");
        return;
      }
      if (endSec <= startSec) {
        showToast("End time must be greater than start time", "error");
        return;
      }
    }

    const formatMap: Record<AudioFormatUI, DownloadOptions["audioFormat"]> = {
      MP3: "mp3",
      "M4A/AAC": "m4a",
      OPUS: "opus",
      WAV: "wav",
    };

    const options: DownloadOptions = {
      mode: "audio",
      audioFormat: formatMap[audioFormat],
      audioBitrate: audioFormat === "WAV" ? undefined : audioBitrate,
      normalizeLoudness: audioNormalize,
      trimStart: audioEnableTrim ? audioStartTime.trim() : undefined,
      trimEnd: audioEnableTrim ? audioEndTime.trim() : undefined,
      localFile: audioIsLocalFile,
    };

    const label = audioIsLocalFile
      ? cleanSource.split(/[\\/]/).pop() || cleanSource
      : cleanSource;

    enqueueDownloads([
      {
        title: `Audio: ${label}`,
        url: cleanSource,
        source: "audio",
        format: audioFormat,
        quality: audioFormat === "WAV" ? "Lossless" : audioBitrate,
        options,
      },
    ]);
    showToast(`Started audio extraction (${audioFormat})`, "success");
  }, [
    audioSource,
    audioIsLocalFile,
    audioFormat,
    audioBitrate,
    audioNormalize,
    audioEnableTrim,
    audioStartTime,
    audioEndTime,
    enqueueDownloads,
    showToast,
  ]);

  const runningDownloads = useMemo(
    () =>
      downloads.filter(
        (d) =>
          d.status === "downloading" ||
          d.status === "queued" ||
          d.status === "paused",
      ),
    [downloads],
  );

  return (
    <DownloadContext.Provider
      value={{
        downloads,
        runningDownloads,
        history,
        enqueueDownloads,
        pauseDownload,
        resumeDownload,
        cancelDownload,
        openOutputFolder,
        toast,
        showToast,
        dismissToast,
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
        audioSource,
        setAudioSource,
        audioIsLocalFile,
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
      }}
    >
      {children}
    </DownloadContext.Provider>
  );
};

export const useDownloads = () => {
  const ctx = useContext(DownloadContext);
  if (!ctx) {
    throw new Error("useDownloads must be used inside DownloadProvider");
  }
  return ctx;
};
