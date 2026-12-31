import { DeviceEventEmitter, NativeModules } from "react-native";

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

interface AndroidRustDlBridge {
  initEngine(cacheDir: string, ffmpegPath: string, ffprobePath: string): Promise<string>;
  extractMediaInfo(url: string, optionsJson: string): Promise<string>;
  startDownload(requestJson: string, postProcessJson: string): Promise<string>;
  cancelDownload(taskId: string): Promise<string>;
  probeMediaFile(filePath: string): Promise<string>;
  checkAndUpdateExtractors(): Promise<string>;
  getExtractorsVersion(): Promise<string>;
}

const nativeBinding: AndroidRustDlBridge | undefined =
  NativeModules?.RustDlNative as AndroidRustDlBridge | undefined;

const activeListeners = new Map<string, ProgressListener>();
let progressSubscribed = false;

function ensureProgressSubscription() {
  if (progressSubscribed || !nativeBinding) return;
  progressSubscribed = true;
  DeviceEventEmitter.addListener("HameliDownloadProgress", (rawJson: string) => {
    try {
      const p = JSON.parse(rawJson);
      const mapped: DownloadProgress = {
        taskId: p.task_id,
        state: p.state,
        progressPercent: p.progress_percent ?? 0,
        downloadedBytes: p.downloaded_bytes ?? 0,
        totalBytes: p.total_bytes ?? undefined,
        speedBytesPerSec: p.speed_bytes_per_sec ?? 0,
        etaSeconds: p.eta_seconds ?? undefined,
        outputPath: p.output_path ?? undefined,
        errorMessage: p.error_message ?? undefined,
      };
      activeListeners.get(mapped.taskId)?.onProgress(mapped);
    } catch {
      // Ignore malformed progress frames
    }
  });
}

function unwrapResponse<T>(rawJson: string): T {
  const parsed = JSON.parse(rawJson) as { ok: boolean; data?: T; error?: string };
  if (!parsed.ok) {
    throw new Error(parsed.error || "Rust core call failed");
  }
  return parsed.data as T;
}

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
  if (!nativeBinding) return;
  ensureProgressSubscription();
  const raw = await nativeBinding.initEngine(cacheDir, ffmpegPath, ffprobePath);
  unwrapResponse(raw);
}

export async function extractMediaInfo(
  url: string,
  options: ExtractOptions = {},
): Promise<MediaInfo> {
  if (!nativeBinding) {
    throw new Error(
      "Rust native module (RustDlNative) is not linked. Build the Android APK via `npm run android:apk`.",
    );
  }
  const optsJson = JSON.stringify({
    cookies: options.cookies ?? null,
    user_agent: options.userAgent ?? null,
    proxy_url: options.proxyUrl ?? null,
  });
  const raw = await nativeBinding.extractMediaInfo(url, optsJson);
  const d = unwrapResponse<Record<string, any>>(raw);
  return {
    id: d.id,
    title: d.title,
    uploader: d.uploader ?? undefined,
    durationSeconds: d.duration_seconds ?? undefined,
    thumbnailUrl: d.thumbnail_url ?? undefined,
    webpageUrl: d.webpage_url,
    platform: d.platform,
    extractorSource: d.extractor_source,
    formats: (d.formats ?? []).map((f: Record<string, any>) => ({
      formatId: f.format_id,
      label: f.label,
      ext: f.ext,
      kind: f.kind,
      url: f.url,
      pairedAudioUrl: f.paired_audio_url ?? undefined,
      pairedAudioCodec: f.paired_audio_codec ?? undefined,
      videoCodec: f.video_codec ?? undefined,
      audioCodec: f.audio_codec ?? undefined,
      width: f.width ?? undefined,
      height: f.height ?? undefined,
      fps: f.fps ?? undefined,
      bitrateKbps: f.bitrate_kbps ?? undefined,
      filesizeBytes: f.filesize_bytes ?? undefined,
      httpHeaders: f.http_headers ?? {},
    })),
  };
}

export async function startDownload(
  request: DownloadRequest,
  postProcess: PostProcessOptions,
  listener: ProgressListener,
): Promise<string> {
  if (!nativeBinding) {
    throw new Error(
      "Rust native module (RustDlNative) is not linked. Build the Android APK via `npm run android:apk`.",
    );
  }
  ensureProgressSubscription();
  activeListeners.set(request.taskId, listener);

  const reqJson = JSON.stringify({
    task_id: request.taskId,
    media_title: request.mediaTitle,
    uploader: request.uploader ?? null,
    thumbnail_url: request.thumbnailUrl ?? null,
    output_dir: request.outputDir.replace(/^file:\/\//, ""),
    output_filename: request.outputFilename ?? null,
    parallel_connections: request.parallelConnections,
    format: {
      format_id: request.format.formatId,
      label: request.format.label,
      ext: request.format.ext,
      kind: request.format.kind,
      url: request.format.url,
      paired_audio_url: request.format.pairedAudioUrl ?? null,
      paired_audio_codec: request.format.pairedAudioCodec ?? null,
      video_codec: request.format.videoCodec ?? null,
      audio_codec: request.format.audioCodec ?? null,
      width: request.format.width ?? null,
      height: request.format.height ?? null,
      fps: request.format.fps ?? null,
      bitrate_kbps: request.format.bitrateKbps ?? null,
      filesize_bytes: request.format.filesizeBytes ?? null,
      http_headers: request.format.httpHeaders,
    },
  });

  const ppJson = JSON.stringify({
    container: postProcess.container,
    audio_bitrate_kbps: postProcess.audioBitrateKbps ?? null,
    embed_metadata: postProcess.embedMetadata,
    embed_thumbnail: postProcess.embedThumbnail,
    subtitle_path: postProcess.subtitlePath ?? null,
    force_ffmpeg: postProcess.forceFfmpeg,
  });

  try {
    const raw = await nativeBinding.startDownload(reqJson, ppJson);
    return unwrapResponse<string>(raw);
  } finally {
    activeListeners.delete(request.taskId);
  }
}

export async function cancelDownload(taskId: string): Promise<void> {
  if (!nativeBinding) return;
  const raw = await nativeBinding.cancelDownload(taskId);
  unwrapResponse(raw);
}

export async function probeMediaFile(filePath: string): Promise<ProbeInfo> {
  if (!nativeBinding) {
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
  const raw = await nativeBinding.probeMediaFile(filePath);
  const d = unwrapResponse<Record<string, any>>(raw);
  return {
    filePath: d.file_path,
    formatName: d.format_name,
    durationSeconds: d.duration_seconds ?? 0,
    sizeBytes: d.size_bytes ?? 0,
    bitrateKbps: d.bitrate_kbps ?? undefined,
    streamCount: d.stream_count ?? 0,
    videoCodec: d.video_codec ?? undefined,
    audioCodec: d.audio_codec ?? undefined,
    width: d.width ?? undefined,
    height: d.height ?? undefined,
    streams: (d.streams ?? []).map((s: Record<string, any>) => ({
      index: s.index,
      codecType: s.codec_type,
      codecName: s.codec_name,
      width: s.width ?? undefined,
      height: s.height ?? undefined,
      bitrateKbps: s.bitrate_kbps ?? undefined,
      sampleRate: s.sample_rate ?? undefined,
      channels: s.channels ?? undefined,
    })),
  };
}

export async function checkAndUpdateExtractors(): Promise<OtaUpdateStatus> {
  if (!nativeBinding) {
    return {
      updated: false,
      currentVersion: "built-in-0.1.0",
      updatedScripts: [],
      checkedAtEpochMs: Date.now(),
    };
  }
  const raw = await nativeBinding.checkAndUpdateExtractors();
  const d = unwrapResponse<Record<string, any>>(raw);
  return {
    updated: Boolean(d.updated),
    currentVersion: d.current_version ?? "built-in-0.1.0",
    updatedScripts: d.updated_scripts ?? [],
    checkedAtEpochMs: d.checked_at_epoch_ms ?? Date.now(),
  };
}

export async function getExtractorsVersion(): Promise<string> {
  if (!nativeBinding) return "built-in-0.1.0";
  const raw = await nativeBinding.getExtractorsVersion();
  return unwrapResponse<string>(raw);
}
