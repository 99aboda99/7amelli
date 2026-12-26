import type {
  BinariesStatus,
  BinariesVersions,
  CancelDownloadPayload,
  CancelDownloadResult,
  DownloadProgress,
  InspectPlaylistResult,
  InspectUrlResult,
  StartDownloadPayload,
  StartDownloadResult,
} from "../global";

const SERVER_URL_KEY = "hamali.serverUrl";

const NULL_BINARIES: BinariesStatus = {
  ytdlp: null,
  ffmpeg: null,
  ffprobe: null,
  ffmpegDir: null,
};

const NULL_VERSIONS: BinariesVersions = {
  "yt-dlp": null,
  ffmpeg: null,
  ffprobe: null,
};

const progressListeners = new Set<(data: DownloadProgress) => void>();
let activeEventSource: EventSource | null = null;
let activeEventSourceUrl = "";

function normalizeHttpUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return trimmed.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

function safeGetStoredServerUrl(): string | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage.getItem(SERVER_URL_KEY);
  } catch {
    return null;
  }
}

function safeSetStoredServerUrl(value: string): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(SERVER_URL_KEY, value);
  } catch {
    // Ignore storage quota/security errors
  }
}

function safeRemoveStoredServerUrl(): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.removeItem(SERVER_URL_KEY);
  } catch {
    // Ignore storage security errors
  }
}

function closeProgressSource(): void {
  if (activeEventSource) {
    try {
      activeEventSource.close();
    } catch {
      // Ignore close error
    }
    activeEventSource = null;
    activeEventSourceUrl = "";
  }
}

function ensureProgressSource(): void {
  if (progressListeners.size === 0) {
    closeProgressSource();
    return;
  }

  const baseUrl = getServerUrl();
  if (!baseUrl || typeof EventSource === "undefined") {
    closeProgressSource();
    return;
  }

  if (activeEventSource && activeEventSourceUrl === baseUrl) {
    return;
  }

  closeProgressSource();

  try {
    const source = new EventSource(`${baseUrl}/api/download/progress`);
    activeEventSource = source;
    activeEventSourceUrl = baseUrl;

    source.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as DownloadProgress;
        if (
          data.status === "done" &&
          data.id &&
          typeof document !== "undefined"
        ) {
          const link = document.createElement("a");
          link.href = `${baseUrl}/api/download/file/${encodeURIComponent(data.id)}`;
          link.download = "";
          link.style.display = "none";
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        }
        progressListeners.forEach((listener) => {
          try {
            listener(data);
          } catch {
            // Isolate listener errors
          }
        });
      } catch {
        // Ignore malformed SSE payload
      }
    };

    source.onerror = () => {
      // Close on error to prevent tight reconnect loops against unreachable/invalid servers
      if (activeEventSource === source) {
        closeProgressSource();
      } else {
        try {
          source.close();
        } catch {
          // Ignore close error
        }
      }
    };
  } catch {
    closeProgressSource();
  }
}

export function getServerUrl(): string {
  const stored = safeGetStoredServerUrl();
  if (stored !== null && stored.trim() !== "") {
    return normalizeHttpUrl(stored) ?? "";
  }

  const envUrl =
    typeof import.meta !== "undefined" && import.meta.env
      ? (import.meta.env.VITE_HAMALI_SERVER_URL as string | undefined)
      : undefined;
  if (envUrl && envUrl.trim() !== "") {
    return normalizeHttpUrl(envUrl) ?? "";
  }

  return "";
}

export function setServerUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (trimmed === "") {
    safeRemoveStoredServerUrl();
    closeProgressSource();
    return "";
  }

  const normalized = normalizeHttpUrl(trimmed);
  if (!normalized) {
    throw new Error("Server URL must be a valid http:// or https:// URL.");
  }

  safeSetStoredServerUrl(normalized);
  closeProgressSource();
  if (progressListeners.size > 0) {
    ensureProgressSource();
  }
  return normalized;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    let errorMessage = `Request failed with status ${response.status}`;
    try {
      const errBody = (await response.json()) as { error?: string };
      if (errBody?.error) {
        errorMessage = errBody.error;
      }
    } catch {
      // Ignore non-JSON error body
    }
    throw new Error(errorMessage);
  }
  return (await response.json()) as T;
}

type DirectoryPickerWindow = Window & {
  showDirectoryPicker?: () => Promise<{ name: string }>;
};

export function createMobileBridge(): Window["hamali"] {
  return {
    checkBinaries: async (): Promise<BinariesStatus> => {
      const baseUrl = getServerUrl();
      if (!baseUrl) {
        return { ...NULL_BINARIES };
      }
      try {
        return await fetchJson<BinariesStatus>(`${baseUrl}/api/binaries/check`);
      } catch {
        return { ...NULL_BINARIES };
      }
    },

    getVersions: async (): Promise<BinariesVersions> => {
      const baseUrl = getServerUrl();
      if (!baseUrl) {
        return { ...NULL_VERSIONS };
      }
      try {
        return await fetchJson<BinariesVersions>(
          `${baseUrl}/api/binaries/versions`,
        );
      } catch {
        return { ...NULL_VERSIONS };
      }
    },

    inspectUrl: async (url: string): Promise<InspectUrlResult> => {
      const baseUrl = getServerUrl();
      if (!baseUrl) {
        return {
          ok: false,
          error:
            "Backend server URL is not configured. Set it in Settings or localStorage (hamali.serverUrl).",
        };
      }
      try {
        return await fetchJson<InspectUrlResult>(
          `${baseUrl}/api/link/inspect`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url }),
          },
        );
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error ? err.message : "Failed to inspect link",
        };
      }
    },

    inspectPlaylist: async (url: string): Promise<InspectPlaylistResult> => {
      const baseUrl = getServerUrl();
      if (!baseUrl) {
        return {
          ok: false,
          error:
            "Backend server URL is not configured. Set it in Settings or localStorage (hamali.serverUrl).",
        };
      }
      try {
        return await fetchJson<InspectPlaylistResult>(
          `${baseUrl}/api/playlist/inspect`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url }),
          },
        );
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error ? err.message : "Failed to inspect playlist",
        };
      }
    },

    pickFolder: async (_defaultPath?: string): Promise<string | null> => {
      if (typeof window === "undefined") return null;
      const pickerWindow = window as DirectoryPickerWindow;
      if (typeof pickerWindow.showDirectoryPicker === "function") {
        try {
          const handle = await pickerWindow.showDirectoryPicker();
          return handle?.name ?? null;
        } catch {
          return null;
        }
      }
      return null;
    },

    pickFile: async (): Promise<string | null> => {
      if (typeof document === "undefined" || typeof window === "undefined") {
        return null;
      }

      return new Promise<string | null>((resolve) => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept =
          "video/*,audio/*,.mp4,.mkv,.webm,.mov,.avi,.mp3,.m4a,.wav,.opus,.flac";
        input.style.display = "none";

        let settled = false;
        let settleTimer: ReturnType<typeof setTimeout> | null = null;

        const cleanup = () => {
          if (settleTimer !== null) {
            clearTimeout(settleTimer);
            settleTimer = null;
          }
          input.removeEventListener("change", onChange);
          window.removeEventListener("focus", onFocus);
          if (input.parentNode) {
            input.parentNode.removeChild(input);
          }
        };

        const finish = (value: string | null) => {
          if (settled) return;
          settled = true;
          cleanup();
          resolve(value);
        };

        const onChange = () => {
          const fileName = input.files?.[0]?.name ?? null;
          finish(fileName);
        };

        const onFocus = () => {
          if (settled) return;
          // 400ms settle timeout avoids Chromium/Android WebView focus-before-change race
          settleTimer = setTimeout(() => {
            const fileName = input.files?.[0]?.name ?? null;
            finish(fileName);
          }, 400);
        };

        input.addEventListener("change", onChange, { once: true });
        window.addEventListener("focus", onFocus, { once: true });

        document.body.appendChild(input);
        input.click();
      });
    },

    openFolder: async (_folderPath?: string): Promise<string> => {
      return "";
    },

    startDownload: async (
      payload: StartDownloadPayload,
    ): Promise<StartDownloadResult> => {
      if (payload.options?.localFile === true) {
        return {
          ok: false,
          error:
            "Local file audio extraction requires the desktop app; please provide a URL on mobile.",
        };
      }

      const baseUrl = getServerUrl();
      if (!baseUrl) {
        return {
          ok: false,
          error:
            "Backend server URL is not configured. Configure a Hameli server URL in Settings to start downloads.",
        };
      }

      try {
        return await fetchJson<StartDownloadResult>(
          `${baseUrl}/api/download/start`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          },
        );
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error ? err.message : "Failed to start download",
        };
      }
    },

    cancelDownload: async (
      payload: CancelDownloadPayload,
    ): Promise<CancelDownloadResult> => {
      const baseUrl = getServerUrl();
      if (!baseUrl) {
        return { ok: false, reason: "not-found" };
      }

      try {
        return await fetchJson<CancelDownloadResult>(
          `${baseUrl}/api/download/cancel`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          },
        );
      } catch {
        return { ok: false, reason: "not-found" };
      }
    },

    onProgress: (cb: (data: DownloadProgress) => void): (() => void) => {
      progressListeners.add(cb);
      ensureProgressSource();

      return () => {
        progressListeners.delete(cb);
        if (progressListeners.size === 0) {
          closeProgressSource();
        }
      };
    },
  };
}

export function registerMobileBridge(): void {
  if (typeof window !== "undefined" && !window.hamali) {
    window.hamali = createMobileBridge();
  }
}
