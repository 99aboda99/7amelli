import { app } from "electron";
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import type { BinariesStatus, BinaryName } from "../global";

const execFileAsync = promisify(execFile);

function candidateDirs(): string[] {
  const exe = process.platform === "win32" ? ".exe" : "";
  const names = [`yt-dlp${exe}`, `ffmpeg${exe}`, `ffprobe${exe}`];

  const dirs = app.isPackaged
    ? [path.join(process.resourcesPath, "bin")]
    : [
        path.resolve(process.cwd(), "resources", "bin"),
        path.resolve(__dirname, "..", "..", "resources", "bin"),
        path.resolve(__dirname, "..", "..", "..", "resources", "bin"),
      ];

  return dirs.filter((dir) =>
    names.some((file) => fs.existsSync(path.join(dir, file))),
  );
}

export function resolveBinary(name: BinaryName): string | null {
  const exeName = process.platform === "win32" ? `${name}.exe` : name;
  for (const dir of candidateDirs()) {
    const fullPath = path.join(dir, exeName);
    if (fs.existsSync(fullPath)) return fullPath;
  }
  return null;
}

export function getBinariesStatus(): BinariesStatus {
  const ytdlp = resolveBinary("yt-dlp");
  const ffmpeg = resolveBinary("ffmpeg");
  const ffprobe = resolveBinary("ffprobe");

  return {
    ytdlp,
    ffmpeg,
    ffprobe,
    ffmpegDir: ffmpeg ? path.dirname(ffmpeg) : null,
  };
}

async function getBinaryVersion(
  binPath: string | null,
  args: string[],
  regex?: RegExp,
): Promise<string | null> {
  if (!binPath) return null;
  try {
    const { stdout } = await execFileAsync(binPath, args, {
      timeout: 15000,
      windowsHide: true,
    });
    const firstLine = stdout.trim().split(/\r?\n/)[0]?.trim() ?? "";
    if (!firstLine) return null;
    return regex ? (firstLine.match(regex)?.[1] ?? firstLine) : firstLine;
  } catch {
    return null;
  }
}

export async function getAllBinaryVersions() {
  const status = getBinariesStatus();
  const [ytdlp, ffmpeg, ffprobe] = await Promise.all([
    getBinaryVersion(status.ytdlp, ["--version"]),
    getBinaryVersion(status.ffmpeg, ["-version"], /ffmpeg version (\S+)/i),
    getBinaryVersion(status.ffprobe, ["-version"], /ffprobe version (\S+)/i),
  ]);

  return {
    "yt-dlp": ytdlp,
    ffmpeg,
    ffprobe,
    ffmpegDir: status.ffmpegDir,
  };
}
