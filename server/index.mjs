import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const PORT = Number(process.env.PORT || 8787);
const TMP_ROOT = path.join(os.tmpdir(), "hameli-downloads");
fs.mkdirSync(TMP_ROOT, { recursive: true });

const activeDownloads = new Map();
const completedFiles = new Map();
const sseClients = new Set();

function broadcastProgress(payload) {
  const frame = `data: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(frame);
    } catch {
      sseClients.delete(res);
    }
  }
}

function setCors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

function sendJson(res, status, data) {
  setCors(res);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

async function readJsonBody(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 1024 * 1024) {
      throw new Error("Request body too large");
    }
  }
  return raw ? JSON.parse(raw) : {};
}

async function commandVersion(cmd, args, regex) {
  try {
    const { stdout } = await execFileAsync(cmd, args, {
      timeout: 15000,
      windowsHide: true,
    });
    const first = stdout.trim().split(/\r?\n/)[0]?.trim() || "";
    if (!first) return null;
    return regex ? (first.match(regex)?.[1] ?? first) : first;
  } catch {
    return null;
  }
}

function formatDuration(seconds) {
  if (!seconds || !Number.isFinite(seconds)) return "--:--";
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return hrs > 0
    ? `${hrs}:${pad(mins)}:${pad(secs)}`
    : `${pad(mins)}:${pad(secs)}`;
}

function buildYtdlpArgs(url, jobDir, options = {}) {
  const args = [
    "--newline",
    "--no-playlist",
    "--js-runtimes",
    "node",
    "-P",
    jobDir,
    "-o",
    "%(title).120s [%(id)s].%(ext)s",
  ];

  if (options.mode === "audio") {
    const audioFormat = options.audioFormat || "mp3";
    args.push("-x", "--audio-format", audioFormat);
    if (options.audioBitrate && audioFormat !== "wav") {
      args.push("--audio-quality", String(options.audioBitrate).toUpperCase());
    }
    if (options.normalizeLoudness) {
      args.push("--postprocessor-args", "ExtractAudio:-af loudnorm");
    }
    if (options.trimStart && options.trimEnd) {
      args.push("--download-sections", `*${options.trimStart}-${options.trimEnd}`);
    }
  } else {
    const rawQuality = (options.quality || "").trim();
    let formatSelector = "bv*+ba/b";
    if (rawQuality && rawQuality !== "best") {
      const height = rawQuality.replace(/\D/g, "");
      formatSelector = height
        ? `bv*[height<=${height}]+ba/b[height<=${height}]/b`
        : "bv*+ba/b";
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

  args.push(url);
  return args;
}

function scheduleCleanup(id, jobDir) {
  setTimeout(() => {
    completedFiles.delete(id);
    fs.rm(jobDir, { recursive: true, force: true }, () => {});
  }, 15 * 60 * 1000);
}

const server = http.createServer(async (req, res) => {
  setCors(res);
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = reqUrl.pathname;

  try {
    if (req.method === "GET" && pathname === "/health") {
      return sendJson(res, 200, { ok: true, service: "hameli-cloud-server" });
    }

    if (req.method === "GET" && pathname === "/api/binaries/check") {
      const [ytdlp, ffmpeg, ffprobe] = await Promise.all([
        commandVersion("yt-dlp", ["--version"]),
        commandVersion("ffmpeg", ["-version"], /ffmpeg version (\S+)/i),
        commandVersion("ffprobe", ["-version"], /ffprobe version (\S+)/i),
      ]);
      return sendJson(res, 200, {
        ytdlp: ytdlp ? "yt-dlp" : null,
        ffmpeg: ffmpeg ? "ffmpeg" : null,
        ffprobe: ffprobe ? "ffprobe" : null,
        ffmpegDir: ffmpeg ? "/usr/bin" : null,
      });
    }

    if (req.method === "GET" && pathname === "/api/binaries/versions") {
      const [ytdlp, ffmpeg, ffprobe] = await Promise.all([
        commandVersion("yt-dlp", ["--version"]),
        commandVersion("ffmpeg", ["-version"], /ffmpeg version (\S+)/i),
        commandVersion("ffprobe", ["-version"], /ffprobe version (\S+)/i),
      ]);
      return sendJson(res, 200, {
        "yt-dlp": ytdlp,
        ffmpeg,
        ffprobe,
      });
    }

    if (req.method === "GET" && pathname === "/api/download/progress") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      });
      res.write(": connected\n\n");
      sseClients.add(res);
      const heartbeat = setInterval(() => {
        try {
          res.write(": ping\n\n");
        } catch {
          clearInterval(heartbeat);
          sseClients.delete(res);
        }
      }, 25000);
      req.on("close", () => {
        clearInterval(heartbeat);
        sseClients.delete(res);
      });
      return;
    }

    if (req.method === "POST" && pathname === "/api/link/inspect") {
      const { url } = await readJsonBody(req);
      const cleanUrl = String(url || "").trim();
      if (!cleanUrl) return sendJson(res, 400, { ok: false, error: "URL is required" });

      try {
        const { stdout } = await execFileAsync(
          "yt-dlp",
          ["--dump-single-json", "--no-playlist", "--skip-download", "--js-runtimes", "node", cleanUrl],
          { timeout: 30000, maxBuffer: 15 * 1024 * 1024 },
        );
        const info = JSON.parse(stdout);
        return sendJson(res, 200, {
          ok: true,
          title: info.title || cleanUrl,
          duration: info.duration_string || formatDuration(info.duration),
          thumbnail: info.thumbnail || undefined,
          uploader: info.uploader || info.channel || undefined,
        });
      } catch (err) {
        return sendJson(res, 200, {
          ok: false,
          error: err instanceof Error ? err.message : "Failed to inspect URL",
        });
      }
    }

    if (req.method === "POST" && pathname === "/api/playlist/inspect") {
      const { url } = await readJsonBody(req);
      const cleanUrl = String(url || "").trim();
      if (!cleanUrl) return sendJson(res, 400, { ok: false, error: "Playlist URL is required" });

      try {
        const { stdout } = await execFileAsync(
          "yt-dlp",
          ["--flat-playlist", "--dump-single-json", "--skip-download", cleanUrl],
          { timeout: 35000, maxBuffer: 25 * 1024 * 1024 },
        );
        const info = JSON.parse(stdout);
        const rawEntries = Array.isArray(info.entries) ? info.entries : [];
        const entries = rawEntries
          .filter((e) => e && (e.id || e.url))
          .map((e, idx) => {
            const videoId = String(e.id ?? idx + 1);
            const videoUrl =
              typeof e.url === "string" && e.url.startsWith("http")
                ? e.url
                : `https://www.youtube.com/watch?v=${videoId}`;
            const thumbs = Array.isArray(e.thumbnails) ? e.thumbnails : [];
            const thumbnail =
              (typeof e.thumbnail === "string" && e.thumbnail) ||
              thumbs[thumbs.length - 1]?.url ||
              undefined;
            return {
              index: idx + 1,
              id: videoId,
              title: typeof e.title === "string" && e.title.trim() ? e.title.trim() : `Video #${idx + 1}`,
              duration:
                typeof e.duration_string === "string"
                  ? e.duration_string
                  : formatDuration(typeof e.duration === "number" ? e.duration : undefined),
              url: videoUrl,
              thumbnail,
            };
          });
        if (!entries.length) {
          return sendJson(res, 200, { ok: false, error: "No videos found in this playlist" });
        }
        return sendJson(res, 200, { ok: true, title: info.title || "Playlist", entries });
      } catch (err) {
        return sendJson(res, 200, {
          ok: false,
          error: err instanceof Error ? err.message : "Failed to inspect playlist",
        });
      }
    }

    if (req.method === "POST" && pathname === "/api/download/start") {
      const payload = await readJsonBody(req);
      const id = String(payload.id || "").trim();
      const url = String(payload.url || "").trim();
      if (!id || !url) {
        return sendJson(res, 400, { ok: false, error: "id and url are required" });
      }

      const jobDir = path.join(TMP_ROOT, id);
      fs.mkdirSync(jobDir, { recursive: true });
      const args = buildYtdlpArgs(url, jobDir, payload.options || {});
      const child = spawn("yt-dlp", args);
      activeDownloads.set(id, { child, jobDir });

      let stdoutBuffer = "";
      let stderrBuffer = "";

      child.stdout?.on("data", (chunk) => {
        stdoutBuffer += chunk.toString("utf8");
        const lines = stdoutBuffer.split(/\r?\n|\r/);
        stdoutBuffer = lines.pop() ?? "";
        for (const rawLine of lines) {
          const line = rawLine.trim();
          const match = line.match(
            /\[download\]\s+(\d+(?:\.\d+)?)%(?:.*?at\s+([^\s]+))?(?:.*?ETA\s+([^\s]+))?/,
          );
          if (match) {
            broadcastProgress({
              id,
              status: "downloading",
              percent: Number.parseFloat(match[1]) || 0,
              speed: match[2],
              eta: match[3],
            });
          }
        }
      });

      child.stderr?.on("data", (chunk) => {
        stderrBuffer += chunk.toString("utf8");
      });

      child.on("close", (code) => {
        activeDownloads.delete(id);
        if (code === 0) {
          const files = fs.readdirSync(jobDir).filter((f) => !f.endsWith(".part"));
          if (files.length > 0) {
            completedFiles.set(id, {
              filePath: path.join(jobDir, files[0]),
              fileName: files[0],
              jobDir,
            });
            scheduleCleanup(id, jobDir);
          }
          broadcastProgress({
            id,
            status: "done",
            percent: 100,
          });
        } else {
          fs.rm(jobDir, { recursive: true, force: true }, () => {});
          broadcastProgress({
            id,
            status: "error",
            percent: 0,
            error: stderrBuffer.trim().slice(-240) || `Exit code ${code}`,
          });
        }
      });

      child.on("error", (err) => {
        activeDownloads.delete(id);
        fs.rm(jobDir, { recursive: true, force: true }, () => {});
        broadcastProgress({
          id,
          status: "error",
          percent: 0,
          error: err.message,
        });
      });

      return sendJson(res, 200, { ok: true });
    }

    if (req.method === "POST" && pathname === "/api/download/cancel") {
      const { id } = await readJsonBody(req);
      const entry = activeDownloads.get(id);
      if (!entry) {
        return sendJson(res, 200, { ok: false, reason: "not-found" });
      }
      entry.child.kill();
      activeDownloads.delete(id);
      fs.rm(entry.jobDir, { recursive: true, force: true }, () => {});
      return sendJson(res, 200, { ok: true, reason: "killed" });
    }

    if (req.method === "GET" && pathname.startsWith("/api/download/file/")) {
      const id = pathname.replace("/api/download/file/", "");
      const entry = completedFiles.get(id);
      if (!entry || !fs.existsSync(entry.filePath)) {
        return sendJson(res, 404, { ok: false, error: "File expired or not found" });
      }
      const stat = fs.statSync(entry.filePath);
      setCors(res);
      res.writeHead(200, {
        "Content-Type": "application/octet-stream",
        "Content-Length": stat.size,
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(entry.fileName)}`,
      });
      fs.createReadStream(entry.filePath).pipe(res);
      return;
    }

    sendJson(res, 404, { ok: false, error: "Not found" });
  } catch (err) {
    sendJson(res, 500, {
      ok: false,
      error: err instanceof Error ? err.message : "Internal server error",
    });
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Hameli cloud server listening on port ${PORT}`);
});
