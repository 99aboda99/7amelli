import { create } from "zustand";
import * as FileSystem from "expo-file-system";
import * as MediaLibrary from "expo-media-library";
import * as SecureStore from "expo-secure-store";
import {
  cancelDownload as nativeCancelDownload,
  checkAndUpdateExtractors,
  detectPlatformFromUrl,
  extractMediaInfo,
  getExtractorsVersion,
  initEngine,
  probeMediaFile,
  startDownload as nativeStartDownload,
  type DownloadProgress,
  type DownloadState,
  type FormatOption,
  type MediaInfo,
  type OutputContainer,
  type PlatformKind,
  type ProbeInfo,
} from "rust-dl-native";
import type { Language } from "../i18n";
import type { ThemeMode } from "../theme";

export type QualityPreset = "Best" | "1080p" | "720p" | "480p" | "360p";

export interface DownloadTaskItem {
  taskId: string;
  title: string;
  uploader?: string;
  thumbnailUrl?: string;
  platform: PlatformKind;
  container: OutputContainer;
  qualityLabel: string;
  state: DownloadState;
  progressPercent: number;
  downloadedBytes: number;
  totalBytes?: number;
  speedBytesPerSec: number;
  etaSeconds?: number;
  outputPath?: string;
  errorMessage?: string;
  createdAt: number;
}

const SECURE_IG_COOKIE_KEY = "hameli_ig_sessionid";
const SECURE_FB_COOKIE_KEY = "hameli_fb_cookie";

interface AppStoreState {
  engineReady: boolean;
  language: Language;
  themeMode: ThemeMode;

  // Settings
  defaultQuality: QualityPreset;
  mp3BitrateKbps: 128 | 192 | 320;
  parallelConnections: 4 | 6 | 8;
  otaWifiAutoUpdate: boolean;
  otaVersion: string;
  otaLastUpdatedAt: string | null;
  otaChecking: boolean;

  // Secure cookies
  instagramCookie: string;
  facebookCookie: string;

  // Home screen state
  inputUrl: string;
  detectedPlatform: PlatformKind;
  inspecting: boolean;
  inspectedMedia: MediaInfo | null;
  selectedFormatId: string | null;
  selectedContainer: OutputContainer;
  embedMetadataAndCover: boolean;
  statusMessage: string | null;

  // Downloads
  tasks: DownloadTaskItem[];
  probingFile: ProbeInfo | null;

  // Actions
  bootstrapEngine: () => Promise<void>;
  setLanguage: (lang: Language) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setDefaultQuality: (q: QualityPreset) => void;
  setMp3Bitrate: (b: 128 | 192 | 320) => void;
  setParallelConnections: (c: 4 | 6 | 8) => void;
  setOtaWifiAutoUpdate: (enabled: boolean) => void;
  setInputUrl: (url: string) => void;
  setSelectedFormatId: (id: string) => void;
  setSelectedContainer: (container: OutputContainer) => void;
  setEmbedMetadataAndCover: (val: boolean) => void;
  saveSecureCookies: (ig: string, fb: string) => Promise<void>;
  inspectCurrentUrl: (overrideUrl?: string) => Promise<void>;
  enqueueCurrentMedia: () => Promise<void>;
  cancelTask: (taskId: string) => Promise<void>;
  removeTask: (taskId: string) => void;
  probeCompletedTask: (filePath: string) => Promise<void>;
  closeProbeModal: () => void;
  checkOtaUpdatesNow: () => Promise<void>;
}

export const useAppStore = create<AppStoreState>((set, get) => ({
  engineReady: false,
  language: "ar",
  themeMode: "Dark",

  defaultQuality: "1080p",
  mp3BitrateKbps: 192,
  parallelConnections: 4,
  otaWifiAutoUpdate: true,
  otaVersion: "built-in-0.1.0",
  otaLastUpdatedAt: null,
  otaChecking: false,

  instagramCookie: "",
  facebookCookie: "",

  inputUrl: "",
  detectedPlatform: "Unknown",
  inspecting: false,
  inspectedMedia: null,
  selectedFormatId: null,
  selectedContainer: "Mp4",
  embedMetadataAndCover: true,
  statusMessage: null,

  tasks: [],
  probingFile: null,

  bootstrapEngine: async () => {
    try {
      const cacheDir = `${FileSystem.cacheDirectory ?? ""}hameli-core`;
      // On Android, libffmpeg.so & libffprobe.so are extracted by Android into nativeLibraryDir.
      const nativeLibDir = (globalThis as unknown as { __hameliNativeLibDir?: string })
        .__hameliNativeLibDir ?? "";
      const ffmpegPath = nativeLibDir ? `${nativeLibDir}/libffmpeg.so` : "ffmpeg";
      const ffprobePath = nativeLibDir ? `${nativeLibDir}/libffprobe.so` : "ffprobe";

      await initEngine(cacheDir, ffmpegPath, ffprobePath);
      const [ver, igCookie, fbCookie] = await Promise.all([
        getExtractorsVersion().catch(() => "built-in-0.1.0"),
        SecureStore.getItemAsync(SECURE_IG_COOKIE_KEY).catch(() => ""),
        SecureStore.getItemAsync(SECURE_FB_COOKIE_KEY).catch(() => ""),
      ]);

      set({
        engineReady: true,
        otaVersion: ver,
        instagramCookie: igCookie ?? "",
        facebookCookie: fbCookie ?? "",
      });
    } catch {
      set({ engineReady: true });
    }
  },

  setLanguage: (language) => set({ language }),
  setThemeMode: (themeMode) => set({ themeMode }),
  setDefaultQuality: (defaultQuality) => set({ defaultQuality }),
  setMp3Bitrate: (mp3BitrateKbps) => set({ mp3BitrateKbps }),
  setParallelConnections: (parallelConnections) => set({ parallelConnections }),
  setOtaWifiAutoUpdate: (otaWifiAutoUpdate) => set({ otaWifiAutoUpdate }),

  setInputUrl: (inputUrl) =>
    set({
      inputUrl,
      detectedPlatform: detectPlatformFromUrl(inputUrl),
      statusMessage: null,
    }),

  setSelectedFormatId: (selectedFormatId) => set({ selectedFormatId }),
  setSelectedContainer: (selectedContainer) => set({ selectedContainer }),
  setEmbedMetadataAndCover: (embedMetadataAndCover) => set({ embedMetadataAndCover }),

  saveSecureCookies: async (instagramCookie, facebookCookie) => {
    await Promise.all([
      SecureStore.setItemAsync(SECURE_IG_COOKIE_KEY, instagramCookie.trim()),
      SecureStore.setItemAsync(SECURE_FB_COOKIE_KEY, facebookCookie.trim()),
    ]);
    set({ instagramCookie: instagramCookie.trim(), facebookCookie: facebookCookie.trim() });
  },

  inspectCurrentUrl: async (overrideUrl) => {
    const url = (overrideUrl ?? get().inputUrl).trim();
    if (!url) return;

    const platform = detectPlatformFromUrl(url);
    const { instagramCookie, facebookCookie } = get();
    const cookies =
      platform === "Instagram" && instagramCookie
        ? `sessionid=${instagramCookie}`
        : platform === "Facebook" && facebookCookie
          ? facebookCookie
          : undefined;

    set({
      inputUrl: url,
      detectedPlatform: platform,
      inspecting: true,
      statusMessage: null,
    });

    try {
      const info = await extractMediaInfo(url, { cookies });
      set({
        inspecting: false,
        inspectedMedia: info,
        selectedFormatId: info.formats[0]?.formatId ?? null,
      });
    } catch (err) {
      set({
        inspecting: false,
        inspectedMedia: null,
        statusMessage: err instanceof Error ? err.message : "Extraction failed",
      });
    }
  },

  enqueueCurrentMedia: async () => {
    const state = get();
    const media = state.inspectedMedia;
    if (!media) return;

    const chosenFormat: FormatOption | undefined =
      media.formats.find((f) => f.formatId === state.selectedFormatId) ?? media.formats[0];
    if (!chosenFormat) return;

    const taskId = `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const outputDir = `${FileSystem.documentDirectory ?? ""}Downloads/Hameli`;
    await FileSystem.makeDirectoryAsync(outputDir, { intermediates: true }).catch(() => {});

    const newTask: DownloadTaskItem = {
      taskId,
      title: media.title,
      uploader: media.uploader,
      thumbnailUrl: media.thumbnailUrl,
      platform: media.platform,
      container: state.selectedContainer,
      qualityLabel: chosenFormat.label,
      state: "Queued",
      progressPercent: 0,
      downloadedBytes: 0,
      totalBytes: chosenFormat.filesizeBytes,
      speedBytesPerSec: 0,
      createdAt: Date.now(),
    };

    // Auto-clear inspected card & URL input like Desktop Hameli
    set((prev) => ({
      tasks: [newTask, ...prev.tasks],
      inspectedMedia: null,
      inputUrl: "",
      detectedPlatform: "Unknown",
    }));

    try {
      const finalPath = await nativeStartDownload(
        {
          taskId,
          mediaTitle: media.title,
          uploader: media.uploader,
          thumbnailUrl: media.thumbnailUrl,
          format: chosenFormat,
          outputDir,
          parallelConnections: state.parallelConnections,
        },
        {
          container: state.selectedContainer,
          audioBitrateKbps: state.mp3BitrateKbps,
          embedMetadata: state.embedMetadataAndCover,
          embedThumbnail: state.embedMetadataAndCover,
          forceFfmpeg: false,
        },
        {
          onProgress: (p: DownloadProgress) => {
            set((prev) => ({
              tasks: prev.tasks.map((t) =>
                t.taskId === p.taskId
                  ? {
                      ...t,
                      state: p.state,
                      progressPercent: p.progressPercent,
                      downloadedBytes: p.downloadedBytes,
                      totalBytes: p.totalBytes ?? t.totalBytes,
                      speedBytesPerSec: p.speedBytesPerSec,
                      etaSeconds: p.etaSeconds,
                      outputPath: p.outputPath ?? t.outputPath,
                      errorMessage: p.errorMessage,
                    }
                  : t,
              ),
            }));
          },
        },
      );

      // Persist finished media to the Android Gallery / Hameli album
      if (finalPath) {
        const fileUri = finalPath.startsWith("file://") ? finalPath : `file://${finalPath}`;
        try {
          const perm = await MediaLibrary.requestPermissionsAsync();
          if (perm.granted) {
            const asset = await MediaLibrary.createAssetAsync(fileUri);
            const album = await MediaLibrary.getAlbumAsync("Hameli");
            if (album) {
              await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
            } else {
              await MediaLibrary.createAlbumAsync("Hameli", asset, false);
            }
          }
        } catch {
          // Non-fatal: file remains accessible in app Downloads/Hameli and via Share
        }
      }
    } catch (err) {
      set((prev) => ({
        tasks: prev.tasks.map((t) =>
          t.taskId === taskId
            ? {
                ...t,
                state: "Failed",
                errorMessage: err instanceof Error ? err.message : "Download failed",
              }
            : t,
        ),
      }));
    }
  },

  cancelTask: async (taskId) => {
    await nativeCancelDownload(taskId);
    set((prev) => ({
      tasks: prev.tasks.map((t) =>
        t.taskId === taskId ? { ...t, state: "Cancelled" } : t,
      ),
    }));
  },

  removeTask: (taskId) =>
    set((prev) => ({
      tasks: prev.tasks.filter((t) => t.taskId !== taskId),
    })),

  probeCompletedTask: async (filePath) => {
    const info = await probeMediaFile(filePath);
    set({ probingFile: info });
  },

  closeProbeModal: () => set({ probingFile: null }),

  checkOtaUpdatesNow: async () => {
    set({ otaChecking: true });
    try {
      const res = await checkAndUpdateExtractors();
      set({
        otaChecking: false,
        otaVersion: res.currentVersion,
        otaLastUpdatedAt: new Date(res.checkedAtEpochMs).toLocaleString(),
      });
    } catch {
      set({ otaChecking: false });
    }
  },
}));
