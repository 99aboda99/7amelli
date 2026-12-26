import { app, BrowserWindow, dialog, ipcMain, shell } from "electron";
import type { CancelDownloadPayload, StartDownloadPayload } from "../global";
import { getAllBinaryVersions, getBinariesStatus } from "./binaries";
import {
  cancelDownload,
  inspectPlaylist,
  inspectUrl,
  startDownload,
} from "./downloader";

export function registerIpcHandlers() {
  ipcMain.handle("binaries:check", () => getBinariesStatus());
  ipcMain.handle("binaries:versions", () => getAllBinaryVersions());
  ipcMain.handle("link:inspect", (_event, url: string) => inspectUrl(url));
  ipcMain.handle("playlist:inspect", (_event, url: string) =>
    inspectPlaylist(url),
  );

  ipcMain.handle("shell:open-folder", async (_event, folderPath?: string) => {
    const target = folderPath?.trim() || app.getPath("downloads");
    return shell.openPath(target);
  });

  ipcMain.handle("dialog:pick-folder", async (_event, defaultPath?: string) => {
    const win =
      BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];

    const options: Electron.OpenDialogOptions = {
      defaultPath: defaultPath || app.getPath("downloads"),
      properties: ["openDirectory", "createDirectory"],
    };

    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options);

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    return result.filePaths[0];
  });

  ipcMain.handle("dialog:pick-file", async () => {
    const win =
      BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];

    const options: Electron.OpenDialogOptions = {
      properties: ["openFile"],
      filters: [
        {
          name: "Media Files",
          extensions: ["mp4", "mkv", "webm", "mov", "avi", "mp3", "m4a", "wav", "opus", "flac"],
        },
        { name: "All Files", extensions: ["*"] },
      ],
    };

    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options);

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    return result.filePaths[0];
  });

  ipcMain.handle("download:start", (event, payload: StartDownloadPayload) =>
    startDownload(event, payload),
  );

  ipcMain.handle("download:cancel", (_event, payload: CancelDownloadPayload) =>
    cancelDownload(payload),
  );
}
