/// <reference types="vite/client" />

export type BinaryName = "yt-dlp" | "ffmpeg" | "ffprobe";
export type BinariesVersions = Record<BinaryName, string | null>;

export interface DownloadOptions {
  mode?: "video" | "audio";
  quality?: string;
  container?: "mp4" | "mkv" | "webm";
  audioFormat?: "mp3" | "m4a" | "opus" | "wav";
  audioBitrate?: "128k" | "192k" | "320k";
  normalizeLoudness?: boolean;
  trimStart?: string;
  trimEnd?: string;
  localFile?: boolean;
  subtitles?: boolean;
  embedThumbnail?: boolean;
  playlist?: boolean;
  outputTemplate?: string;
}

export interface StartDownloadPayload {
  id: string;
  url: string;
  outputDir: string;
  options?: DownloadOptions;
}

export interface StartDownloadResult {
  ok: boolean;
  error?: string;
}

export interface CancelDownloadPayload {
  id: string;
}

export interface CancelDownloadResult {
  ok: boolean;
  reason?: "not-found" | "killed";
}

export interface DownloadProgress {
  id: string;
  status?: "downloading" | "done" | "error";
  percent?: number;
  speed?: string;
  eta?: string;
  error?: string;
  rawLine?: string;
}

export interface DownloadDone {
  id: string;
  code: number | null;
  error?: string;
}

export type FormatOption = "MP4" | "MKV" | "MP3";
export type QualityOption =
  | "Best"
  | "1080p"
  | "720p"
  | "480p"
  | "360p"
  | "240p"
  | "144p";

export type HistoryItem = {
  id: string;
  title: string;
  url?: string;
  format: FormatOption | string;
  quality: QualityOption | string;
  status: "Completed" | "Failed";
};

export interface InspectUrlResult {
  ok: boolean;
  title?: string;
  duration?: string;
  thumbnail?: string;
  uploader?: string;
  error?: string;
}

export interface PlaylistVideoItem {
  index: number;
  id: string;
  title: string;
  duration: string;
  url: string;
  thumbnail?: string;
  selected: boolean;
}

export interface InspectPlaylistResult {
  ok: boolean;
  title?: string;
  entries?: Omit<PlaylistVideoItem, "selected">[];
  error?: string;
}

export interface BinariesStatus {
  ytdlp: string | null;
  ffmpeg: string | null;
  ffprobe: string | null;
  ffmpegDir: string | null;
}

declare global {
  interface Window {
    hamali: {
      checkBinaries: () => Promise<BinariesStatus>;
      pickFolder: (defaultPath?: string) => Promise<string | null>;
      pickFile: () => Promise<string | null>;
      openFolder: (folderPath?: string) => Promise<string>;
      getVersions: () => Promise<BinariesVersions>;
      inspectUrl: (url: string) => Promise<InspectUrlResult>;
      inspectPlaylist: (url: string) => Promise<InspectPlaylistResult>;
      startDownload: (
        payload: StartDownloadPayload,
      ) => Promise<StartDownloadResult>;
      cancelDownload: (
        payload: CancelDownloadPayload,
      ) => Promise<CancelDownloadResult>;
      onProgress: (cb: (data: DownloadProgress) => void) => () => void;
    };
  }
}

export {};
