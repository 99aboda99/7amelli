import { app, type IpcMainInvokeEvent } from "electron";
import { execFile, spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import type {
  CancelDownloadPayload,
  CancelDownloadResult,
  DownloadOptions,
  InspectPlaylistResult,
  InspectUrlResult,
  StartDownloadPayload,
  StartDownloadResult,
} from "../global";
import { getBinariesStatus } from "./binaries";

const execFileAsync = promisify(execFile);
const activeDownloads = new Map<string, ChildProcess>();

function resolveWritableOutputDir(rawDir: string): string {
  const trimmed = rawDir.trim();
  const isBrokenDefault = /^C:[\\/]+Users[\\/]+Downloads/i.test(trimmed);
  const candidate = !trimmed || isBrokenDefault ? app.getPath("downloads") : trimmed;

  try {
    fs.mkdirSync(candidate, { recursive: true });
    fs.accessSync(candidate, fs.constants.W_OK);
    return candidate;
  } catch {
    const fallback = app.getPath("downloads");
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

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
      { timeout: 25000, windowsHide: true, maxBuffer: 15 * 1024 * 1024 },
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

export async function inspectPlaylist(
  rawUrl: string,
): Promise<InspectPlaylistResult> {
  const url = rawUrl.trim();
  if (!url) return { ok: false, error: "Playlist URL is required" };

  const { ytdlp: ytdlpPath } = getBinariesStatus();
  if (!ytdlpPath) return { ok: false, error: "yt-dlp binary not found" };

  try {
    const { stdout } = await execFileAsync(
      ytdlpPath,
      ["--flat-playlist", "--dump-single-json", "--skip-download", url],
      { timeout: 30000, windowsHide: true, maxBuffer: 25 * 1024 * 1024 },
    );
    const info = JSON.parse(stdout);
    const rawEntries: Array<Record<string, unknown>> = Array.isArray(
      info.entries,
    )
      ? info.entries
      : [];

    const entries = rawEntries
      .filter((entry) => entry && (entry.id || entry.url))
      .map((entry, idx) => {
        const videoId = String(entry.id ?? idx + 1);
        const rawEntryUrl = typeof entry.url === "string" ? entry.url : "";
        const videoUrl = rawEntryUrl.startsWith("http")
          ? rawEntryUrl
          : `https://www.youtube.com/watch?v=${videoId}`;

        const thumbs = Array.isArray(entry.thumbnails)
          ? (entry.thumbnails as Array<{ url?: string }>)
          : [];
        const thumbnail =
          (typeof entry.thumbnail === "string" && entry.thumbnail) ||
          thumbs[thumbs.length - 1]?.url ||
          undefined;

        return {
          index: idx + 1,
          id: videoId,
          title:
            typeof entry.title === "string" && entry.title.trim()
              ? entry.title.trim()
              : `Video #${idx + 1}`,
          duration:
            typeof entry.duration_string === "string"
              ? entry.duration_string
              : formatDuration(
                  typeof entry.duration === "number"
                    ? entry.duration
                    : undefined,
                ),
          url: videoUrl,
          thumbnail,
        };
      });

    if (entries.length === 0) {
      return { ok: false, error: "No videos found in this playlist" };
    }

    return {
      ok: true,
      title: typeof info.title === "string" ? info.title : "Playlist",
      entries,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to fetch playlist",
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
    "--js-runtimes",
    "node",
    "-P",
    outputDir,
    "-o",
    options.outputTemplate ?? "%(title)s [%(id)s].%(ext)s",
  ];

  args.push(options.playlist ? "--yes-playlist" : "--no-playlist");

  if (options.mode === "audio") {
    const audioFormat = options.audioFormat ?? "mp3";
    args.push("-x", "--audio-format", audioFormat);
    if (options.audioBitrate && audioFormat !== "wav") {
      args.push("--audio-quality", options.audioBitrate.toUpperCase());
    }
    if (options.normalizeLoudness) {
      args.push("--postprocessor-args", "ExtractAudio:-af loudnorm");
    }
    if (options.trimStart && options.trimEnd) {
      args.push(
        "--download-sections",
        `*${options.trimStart}-${options.trimEnd}`,
      );
    }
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

function startLocalAudioExtract(
  event: IpcMainInvokeEvent,
  id: string,
  inputFile: string,
  outputDir: string,
  options: DownloadOptions,
): StartDownloadResult {
  const { ffmpeg: ffmpegPath } = getBinariesStatus();
  if (!ffmpegPath) {
    return { ok: false, error: "ffmpeg binary not found" };
  }

  const ext = options.audioFormat ?? "mp3";
  const baseName = path.basename(inputFile, path.extname(inputFile));
  const outPath = path.join(outputDir, `${baseName}_extracted.${ext}`);

  const args: string[] = ["-y"];
  if (options.trimStart) args.push("-ss", options.trimStart);
  if (options.trimEnd) args.push("-to", options.trimEnd);
  args.push("-i", inputFile, "-vn");

  if (options.normalizeLoudness) {
    args.push("-af", "loudnorm");
  }
  if (options.audioBitrate && ext !== "wav") {
    args.push("-b:a", options.audioBitrate);
  }
  args.push(outPath);

  const child = spawn(ffmpegPath, args, { windowsHide: true });
  activeDownloads.set(id, child);

  event.sender.send("download:progress", {
    id,
    status: "downloading",
    percent: 25,
    speed: "ffmpeg",
    eta: "--",
  });

  let stderrBuffer = "";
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
        error: stderrBuffer.trim().slice(-240) || `ffmpeg exit code ${code}`,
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

export function startDownload(
  event: IpcMainInvokeEvent,
  payload: StartDownloadPayload,
): StartDownloadResult {
  const id = payload.id.trim();
  const url = payload.url.trim();
  const outputDir = resolveWritableOutputDir(payload.outputDir);
  const options = payload.options ?? {};

  if (!id || !url) {
    return { ok: false, error: "id and url are required" };
  }

  if (options.localFile && options.mode === "audio") {
    return startLocalAudioExtract(event, id, url, outputDir, options);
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
