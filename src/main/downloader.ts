import { app, type IpcMainInvokeEvent } from "electron";
import { execFile, spawn, type ChildProcess } from "node:child_process";
import { promisify } from "node:util";
import type {
  CancelDownloadPayload,
  CancelDownloadResult,
  DownloadOptions,
  InspectUrlResult,
  StartDownloadPayload,
  StartDownloadResult,
} from "../global";
import { getBinariesStatus } from "./binaries";

const execFileAsync = promisify(execFile);
const activeDownloads = new Map<string, ChildProcess>();

function formatDuration(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds)) return "--:--";
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0
    ? `${hrs}:${pad(mins)}:${pad(secs)}`
    : `${pad(mins)}:${pad(secs)}`;
}

export async function inspectUrl(rawUrl: string): Promise<InspectUrlResult> {
  const url = rawUrl.trim();
  if (!url) return { ok: false, error: "URL is required" };

  const { ytdlp: ytdlpPath } = getBinariesStatus();
  if (!ytdlpPath) return { ok: false, error: "yt-dlp binary not found" };

  try {
    const { stdout } = await execFileAsync(
      ytdlpPath,
      ["--dump-single-json", "--no-playlist", "--skip-download", url],
      { timeout: 20000, windowsHide: true, maxBuffer: 10 * 1024 * 1024 },
    );
    const info = JSON.parse(stdout);
    return {
      ok: true,
      title: info.title || url,
      duration: info.duration_string || formatDuration(info.duration),
      thumbnail: info.thumbnail || undefined,
      uploader: info.uploader || info.channel || undefined,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to inspect URL",
    };
  }
}

export function buildYtdlpArgs(
  url: string,
  outputDir: string,
  ffmpegDir: string | null,
  options: DownloadOptions = {},
): string[] {
  const args: string[] = [
    "--newline",
    "--continue",
    "-P",
    outputDir,
    "-o",
    options.outputTemplate ?? "%(title)s [%(id)s].%(ext)s",
  ];

  args.push(options.playlist ? "--yes-playlist" : "--no-playlist");

  if (options.mode === "audio") {
    args.push("-x", "--audio-format", options.audioFormat ?? "mp3");
  } else {
    const rawQuality = options.quality?.trim();
    let formatSelector = "bv*+ba/b";

    if (rawQuality && rawQuality !== "best") {
      const isFormatId = /^[\d+]+$/.test(rawQuality);
      if (isFormatId) {
        formatSelector = rawQuality;
      } else {
        const height = rawQuality.replace(/\D/g, "");
        formatSelector = height
          ? `bv*[height<=${height}]+ba/b[height<=${height}]/b`
          : "bv*+ba/b";
      }
    }

    args.push("-f", formatSelector);

    if (options.container) {
      args.push("--merge-output-format", options.container);
    }

    if (options.subtitles) {
      args.push("--write-auto-subs", "--embed-subs");
    }
  }

  if (options.embedThumbnail) {
    args.push("--embed-thumbnail");
  }

  if (ffmpegDir) {
    args.push("--ffmpeg-location", ffmpegDir);
  }

  args.push(url);
  return args;
}

export function startDownload(
  event: IpcMainInvokeEvent,
  payload: StartDownloadPayload,
): StartDownloadResult {
  const id = payload.id.trim();
  const url = payload.url.trim();
  const outputDir = payload.outputDir.trim() || app.getPath("downloads");
  const options = payload.options ?? {};

  if (!id || !url) {
    return { ok: false, error: "id and url are required" };
  }

  const { ytdlp: ytdlpPath, ffmpegDir } = getBinariesStatus();
  if (!ytdlpPath) {
    return { ok: false, error: "yt-dlp binary not found" };
  }

  const args = buildYtdlpArgs(url, outputDir, ffmpegDir, options);
  const child = spawn(ytdlpPath, args, { windowsHide: true });
  activeDownloads.set(id, child);

  let stdoutBuffer = "";
  let stderrBuffer = "";

  child.stdout?.on("data", (chunk: Buffer) => {
    stdoutBuffer += chunk.toString("utf8");
    const lines = stdoutBuffer.split(/\r?\n|\r/);
    stdoutBuffer = lines.pop() ?? "";

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      const match = line.match(
        /\[download\]\s+(\d+(?:\.\d+)?)%(?:.*?at\s+([^\s]+))?(?:.*?ETA\s+([^\s]+))?/,
      );
      if (match) {
        event.sender.send("download:progress", {
          id,
          status: "downloading",
          percent: Number.parseFloat(match[1]) || 0,
          speed: match[2],
          eta: match[3],
        });
      }
    }
  });

  child.stderr?.on("data", (chunk: Buffer) => {
    stderrBuffer += chunk.toString("utf8");
  });

  child.on("close", (code) => {
    activeDownloads.delete(id);
    if (code === 0) {
      event.sender.send("download:progress", {
        id,
        status: "done",
        percent: 100,
      });
    } else {
      event.sender.send("download:progress", {
        id,
        status: "error",
        percent: 0,
        error: stderrBuffer.trim() || `Exit code ${code}`,
      });
    }
  });

  child.on("error", (err) => {
    activeDownloads.delete(id);
    event.sender.send("download:progress", {
      id,
      status: "error",
      percent: 0,
      error: err.message,
    });
  });

  return { ok: true };
}

export function cancelDownload(
  payload: CancelDownloadPayload,
): CancelDownloadResult {
  const proc = activeDownloads.get(payload.id);
  if (!proc) {
    return { ok: false, reason: "not-found" };
  }

  proc.kill();
  activeDownloads.delete(payload.id);
  return { ok: true, reason: "killed" };
}
