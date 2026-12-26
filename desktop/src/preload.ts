import { contextBridge, ipcRenderer } from "electron";
import type {
  CancelDownloadPayload,
  DownloadProgress,
  StartDownloadPayload,
} from "./global";

contextBridge.exposeInMainWorld("versions", {
  node: () => process.versions.node,
  chrome: () => process.versions.chrome,
  electron: () => process.versions.electron,
});

contextBridge.exposeInMainWorld("hamali", {
  checkBinaries: () => ipcRenderer.invoke("binaries:check"),
  getVersions: () => ipcRenderer.invoke("binaries:versions"),
  inspectUrl: (url: string) => ipcRenderer.invoke("link:inspect", url),
  inspectPlaylist: (url: string) =>
    ipcRenderer.invoke("playlist:inspect", url),
  pickFolder: (defaultPath?: string) =>
    ipcRenderer.invoke("dialog:pick-folder", defaultPath),
  pickFile: () => ipcRenderer.invoke("dialog:pick-file"),
  openFolder: (folderPath?: string) =>
    ipcRenderer.invoke("shell:open-folder", folderPath),
  startDownload: (payload: StartDownloadPayload) =>
    ipcRenderer.invoke("download:start", payload),
  cancelDownload: (payload: CancelDownloadPayload) =>
    ipcRenderer.invoke("download:cancel", payload),
  onProgress: (cb: (data: DownloadProgress) => void) => {
    const listener = (_: Electron.IpcRendererEvent, data: DownloadProgress) =>
      cb(data);
    ipcRenderer.on("download:progress", listener);
    return () => ipcRenderer.removeListener("download:progress", listener);
  },
});
