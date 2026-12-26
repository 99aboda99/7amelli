import { app, BrowserWindow } from "electron";
import fs from "node:fs";
import path from "node:path";
import { updateElectronApp } from "update-electron-app";
import { registerIpcHandlers } from "./main/ipc";

declare const MAIN_WINDOW_VITE_DEV_SERVER_URL: string | undefined;
declare const MAIN_WINDOW_VITE_NAME: string;

updateElectronApp();

const createWindow = () => {
  const iconPath =
    process.platform === "win32"
      ? path.join(app.getAppPath(), "assets", "icon.ico")
      : path.join(app.getAppPath(), "assets", "icon.png");

  const preloadCandidateCjs = path.join(__dirname, "preload.cjs");
  const preloadCandidateJs = path.join(__dirname, "preload.js");
  const preloadPath = fs.existsSync(preloadCandidateCjs)
    ? preloadCandidateCjs
    : preloadCandidateJs;

  const win = new BrowserWindow({
    width: 800,
    height: 600,
    icon: iconPath,
    webPreferences: {
      preload: preloadPath,
    },
  });

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    win.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    win.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    );
  }
};

app.on("ready", () => {
  registerIpcHandlers();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
