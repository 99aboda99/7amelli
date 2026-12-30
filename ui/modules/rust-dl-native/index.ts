import { NativeModules } from "react-native";

export type PlatformKind =
  | "YouTube"
  | "TikTok"
  | "Instagram"
  | "Facebook"
  | "TwitterX"
  | "Direct"
  | "Hls"
  | "Unknown";

export type StreamKind = "Muxed" | "VideoOnly" | "AudioOnly" | "Hls";
export type OutputContainer = "Mp4" | "Mkv" | "Mp3" | "M4a" | "Opus";

export type DownloadState =
  | "Queued"
  | "Downloading"
  | "Remuxing"
  | "Converting"
  | "Probing"
  | "Completed"
  | "Cancelled"
  | "Failed";

export interface ExtractOptions {
  cookies?: string;
  userAgent?: string;
  proxyUrl?: string;
}

export interface FormatOption {
  formatId: string;
  label: string;
  ext: string;
  kind: StreamKind;
  url: string;
  pairedAudioUrl?: string;
  pairedAudioCodec?: string;
  videoCodec?: string;
  audioCodec?: string;
  width?: number;
  height?: number;
  fps?: number;
  bitrateKbps?: number;
  filesizeBytes?: number;
  httpHeaders: Record<string, string>;
}

export interface MediaInfo {
  id: string;
  title: string;
  uploader?: string;
  durationSeconds?: number;
  thumbnailUrl?: string;
  webpageUrl: string;
  platform: PlatformKind;
  formats: FormatOption[];
  extractorSource: string;
}

export interface PostProcessOptions {
  container: OutputContainer;
  audioBitrateKbps?: number;
  embedMetadata: boolean;
  embedThumbnail: boolean;
  subtitlePath?: string;
  forceFfmpeg: boolean;
}

export interface DownloadRequest {
  taskId: string;
  mediaTitle: string;
  uploader?: string;
  thumbnailUrl?: string;
  format: FormatOption;
  outputDir: string;
  outputFilename?: string;
  parallelConnections: number;
}

export interface DownloadProgress {
  taskId: string;
  state: DownloadState;
  progressPercent: number;
  downloadedBytes: number;
  totalBytes?: number;
  speedBytesPerSec: number;
  etaSeconds?: number;
  outputPath?: string;
  errorMessage?: string;
}

export interface StreamProbeInfo {
  index: number;
  codecType: string;
  codecName: string;
  width?: number;
  height?: number;
  bitrateKbps?: number;
  sampleRate?: number;
  channels?: number;
}

export interface ProbeInfo {
  filePath: string;
  formatName: string;
  durationSeconds: number;
  sizeBytes: number;
  bitrateKbps?: number;
  streamCount: number;
  videoCodec?: string;
  audioCodec?: string;
  width?: number;
  height?: number;
  streams: StreamProbeInfo[];
}

export interface OtaUpdateStatus {
  updated: boolean;
  currentVersion: string;
  updatedScripts: string[];
  checkedAtEpochMs: number;
}

export interface ProgressListener {
  onProgress: (progress: DownloadProgress) => void;
}

interface NativeRustDlModule {
  initEngine(cacheDir: string, ffmpegPath: string, ffprobePath: string): Promise<void> | void;
  extractMediaInfo(url: string, options: ExtractOptions): Promise<MediaInfo>;
  startDownload(
    request: DownloadRequest,
    postProcess: PostProcessOptions,
    listener: ProgressListener,
  ): Promise<string>;
  cancelDownload(taskId: string): Promise<void> | void;
  probeMediaFile(filePath: string): Promise<ProbeInfo>;
  checkAndUpdateExtractors(): Promise<OtaUpdateStatus>;
  getExtractorsVersion(): Promise<string> | string;
}

const nativeBinding: NativeRustDlModule | undefined =
  (globalThis as unknown as { __rustDlNative?: NativeRustDlModule }).__rustDlNative ??
  (NativeModules?.RustDlNative as NativeRustDlModule | undefined);

export function isNativeRustLinked(): boolean {
  return Boolean(nativeBinding);
}

export function detectPlatformFromUrl(url: string): PlatformKind {
  const lower = url.trim().toLowerCase();
  if (!lower) return "Unknown";
  if (/(youtube\.com|youtu\.be)/.test(lower)) return "YouTube";
  if (/tiktok\.com/.test(lower)) return "TikTok";
  if (/instagram\.com/.test(lower)) return "Instagram";
  if (/(facebook\.com|fb\.watch)/.test(lower)) return "Facebook";
  if (/(x\.com|twitter\.com)/.test(lower)) return "TwitterX";
  if (lower.includes(".m3u8")) return "Hls";
  if (/\.(mp4|webm|m4a|mp3|mkv)(\?|$)/.test(lower)) return "Direct";
  return "Unknown";
}

export async function initEngine(
  cacheDir: string,
  ffmpegPath: string,
  ffprobePath: string,
): Promise<void> {
  if (nativeBinding) {
    await nativeBinding.initEngine(cacheDir, ffmpegPath, ffprobePath);
  }
}

export async function extractMediaInfo(
  url: string,
  options: ExtractOptions = {},
): Promise<MediaInfo> {
  if (nativeBinding) {
    return nativeBinding.extractMediaInfo(url, options);
  }
  throw new Error(
    "Rust native engine (librust_dl_ffi.so) is not linked in this runtime. Build with core/scripts/build-android.ps1 and npx expo run:android.",
  );
}

export async function startDownload(
  request: DownloadRequest,
  postProcess: PostProcessOptions,
  listener: ProgressListener,
): Promise<string> {
  if (nativeBinding) {
    return nativeBinding.startDownload(request, postProcess, listener);
  }
  throw new Error(
    "Rust native engine is not linked in this runtime. Run core/scripts/build-android.ps1 first.",
  );
}

export async function cancelDownload(taskId: string): Promise<void> {
  if (nativeBinding) {
    await nativeBinding.cancelDownload(taskId);
  }
}

export async function probeMediaFile(filePath: string): Promise<ProbeInfo> {
  if (nativeBinding) {
    return nativeBinding.probeMediaFile(filePath);
  }
  return {
    filePath,
    formatName: "mov,mp4,m4a",
    durationSeconds: 0,
    sizeBytes: 0,
    bitrateKbps: 0,
    streamCount: 0,
    streams: [],
  };
}

export async function checkAndUpdateExtractors(): Promise<OtaUpdateStatus> {
  if (nativeBinding) {
    return nativeBinding.checkAndUpdateExtractors();
  }
  return {
    updated: false,
    currentVersion: "built-in-0.1.0",
    updatedScripts: [],
    checkedAtEpochMs: Date.now(),
  };
}

export async function getExtractorsVersion(): Promise<string> {
  if (nativeBinding) {
    return await nativeBinding.getExtractorsVersion();
  }
  return "built-in-0.1.0";
}
